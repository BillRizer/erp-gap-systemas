"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, MoreHorizontal, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { useDebounce } from "@/hooks/use-debounce";
import { brl, deleteRecord, erpKeys, listRecords, setRecordActive, type ErpMeta, type ErpRecord, type Resource } from "@/lib/erp/api";
import { CellValue } from "./cell";
import { FieldInput } from "./field-input";
import { ResourceForm, errorMessage } from "./resource-form";

export function ResourceList({ res, meta }: { res: Resource; meta: ErpMeta }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const dq = useDebounce(q, 300);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<string | undefined>(res.defaultSort);
  const sp = useSearchParams();
  const [filters, setFilters] = useState<Record<string, any>>(() => Object.fromEntries([...sp.entries()].filter(([k]) => k.startsWith("f.")).map(([k, v]) => [k.slice(2), v])));
  const [active, setActive] = useState("all");
  const [dialog, setDialog] = useState<{ rec?: ErpRecord } | null>(null);
  const [toDelete, setToDelete] = useState<ErpRecord | null>(null);

  const params: Record<string, unknown> = { q: dq, page, size: 20, sort, active: active === "all" ? undefined : active };
  for (const [k, v] of Object.entries(filters)) if (v !== undefined && v !== null && v !== "") params[`f.${k}`] = v;

  const query = useQuery({ queryKey: erpKeys.list(res.key, params), queryFn: () => listRecords(res.key, params), placeholderData: keepPreviousData });
  const cols = res.columns.map((k) => res.fields.find((f) => f.key === k)).filter(Boolean) as Resource["fields"];
  const filterFields = res.fields.filter((f) => f.filter && ["select", "ref", "bool", "date", "text"].includes(f.type));
  const compKeys = Object.keys(query.data?.data[0]?.computed ?? {});
  const COMP_LABEL: Record<string, string> = { estoque: "Estoque", reservado: "Reservado", disponivel: "Disponível", saldo: "Saldo" };
  const hasAtivo = res.fields.some((f) => f.key === "ativo");
  const refresh = () => qc.invalidateQueries({ queryKey: erpKeys.all(res.key) });

  const del = useMutation({
    mutationFn: (id: string) => deleteRecord(res.key, id),
    onSuccess: () => { toast.success("Excluído"); setToDelete(null); refresh(); },
    onError: (e) => { toast.error(errorMessage(e)); setToDelete(null); },
  });
  const toggle = useMutation({
    mutationFn: (r: ErpRecord) => setRecordActive(res.key, r.id, !r.active),
    onSuccess: () => refresh(), onError: (e) => toast.error(errorMessage(e)),
  });

  const open = (r: ErpRecord) => (res.simple ? setDialog({ rec: r }) : router.push(`/app/erp/${res.key}/${r.id}`));
  const toggleSort = (k: string) => setSort((s) => (s === `${k}:asc` ? `${k}:desc` : `${k}:asc`));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={`Buscar em ${res.title.toLowerCase()}…`} />
        {hasAtivo && (
          <Select value={active} onValueChange={(v) => { setActive(v); setPage(1); }}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="true">Ativos</SelectItem><SelectItem value="false">Inativos</SelectItem></SelectContent>
          </Select>
        )}
        <div className="ml-auto">
          {res.canWrite && !res.readOnly && (res.simple
            ? <Button onClick={() => setDialog({})}><Plus className="mr-1 size-4" />Novo</Button>
            : <Button asChild><Link href={`/app/erp/${res.key}/new`}><Plus className="mr-1 size-4" />Novo</Link></Button>)}
        </div>
      </div>

      {filterFields.length > 0 && (
        <div className="flex flex-wrap gap-3 rounded-md border bg-muted/30 p-3">
          {filterFields.map((f) => (
            <div key={f.key} className="w-44 space-y-1">
              <span className="text-xs text-muted-foreground">{f.label}</span>
              <FieldInput field={{ ...f, required: false }} value={filters[f.key]} onChange={(v) => { setFilters((s) => ({ ...s, [f.key]: v })); setPage(1); }} ctx={{ resources: meta.resources, labels: query.data?.labels ?? {} }} compact />
            </div>
          ))}
        </div>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Cód.</TableHead>
              {cols.map((c) => {
                const on = sort?.startsWith(c.key + ":");
                return (
                  <TableHead key={c.key} className="cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort(c.key)}>
                    <span className="inline-flex items-center gap-1">{c.label}{on && (sort!.endsWith("asc") ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}</span>
                  </TableHead>
                );
              })}
              {compKeys.filter((k) => COMP_LABEL[k]).map((k) => <TableHead key={k}>{COMP_LABEL[k]}</TableHead>)}
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading && Array.from({ length: 5 }).map((_, i) => <TableRow key={i}><TableCell colSpan={cols.length + 2 + compKeys.length}><Skeleton className="h-5 w-full" /></TableCell></TableRow>)}
            {query.data?.data.length === 0 && <TableRow><TableCell colSpan={cols.length + 2 + compKeys.length} className="py-10 text-center text-muted-foreground">Nenhum registro encontrado</TableCell></TableRow>}
            {query.data?.data.map((r) => (
              <TableRow key={r.id} className={`cursor-pointer ${r.active ? "" : "opacity-50"}`} onClick={() => open(r)}>
                <TableCell className="text-muted-foreground">{r.code}</TableCell>
                {cols.map((c) => <TableCell key={c.key}><CellValue field={c} value={r.data[c.key]} labels={query.data!.labels} res={res} /></TableCell>)}
                {compKeys.filter((k) => COMP_LABEL[k]).map((k) => <TableCell key={k}>{k === "saldo" ? brl(r.computed[k]) : Number(r.computed[k]).toLocaleString("pt-BR")}</TableCell>)}
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Ações"><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => open(r)}><Pencil className="mr-2 size-4" />{res.canWrite ? "Editar" : "Abrir"}</DropdownMenuItem>
                      {res.canWrite && hasAtivo && <DropdownMenuItem onClick={() => toggle.mutate(r)}><Power className="mr-2 size-4" />{r.active ? "Inativar" : "Reativar"}</DropdownMenuItem>}
                      {res.canWrite && !res.readOnly && <><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive" onClick={() => setToDelete(r)}><Trash2 className="mr-2 size-4" />Excluir</DropdownMenuItem></>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination meta={query.data?.meta} onPageChange={setPage} />

      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{dialog?.rec ? `Editar ${res.singular}` : `Novo(a) ${res.singular}`}</DialogTitle></DialogHeader>
          {dialog && <ResourceForm res={res} meta={meta} record={dialog.rec} onSaved={() => { setDialog(null); refresh(); }} onCancel={() => setDialog(null)} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Excluir registro #{toDelete?.code}?</AlertDialogTitle><AlertDialogDescription>Esta ação não pode ser desfeita. Registros em uso por outros cadastros não podem ser excluídos — inative-os.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => toDelete && del.mutate(toDelete.id)}>Excluir</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
