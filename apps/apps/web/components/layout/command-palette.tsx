"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { FileBarChart, FilePlus2, Package, Receipt, Search, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { useErpMeta } from "@/components/erp/erp-page";
import { useDebounce } from "@/hooks/use-debounce";
import { listRecords } from "@/lib/erp/api";
import { flatMenu } from "@/lib/erp/nav";
import { getReports } from "@/lib/erp/ops";

const RECORDS = [
  { resource: "pessoas", group: "Pessoas", icon: User, hint: (d: any) => d.documento },
  { resource: "produtos", group: "Produtos", icon: Package, hint: (d: any) => d.sku },
  { resource: "vendas", group: "Pedidos e Orçamentos", icon: Receipt, hint: (d: any) => d.tipo_doc },
] as const;

/** Atalho global: Ctrl/Cmd+K abre e fecha a paleta. */
export function useCommandK() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  return { open, setOpen };
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const { data: meta } = useErpMeta();
  const [q, setQ] = useState("");
  const dq = useDebounce(q.trim(), 250);
  useEffect(() => { if (!open) setQ(""); }, [open]);

  const reports = useQuery({ queryKey: ["ops", "reports"], queryFn: getReports, enabled: open, retry: false, staleTime: 10 * 60_000 });
  const records = useQuery({
    queryKey: ["cmdk", "records", dq],
    enabled: open && dq.length >= 2,
    queryFn: async () => {
      const out = await Promise.all(RECORDS.filter((r) => meta?.resources[r.resource]).map(async (r) => {
        const l = await listRecords(r.resource, { q: dq, size: 5 }).catch(() => null);
        const res = meta!.resources[r.resource];
        return (l?.data ?? []).map((rec) => ({ ...r, id: rec.id, label: [res.label ?? "nome"].flat().map((k) => rec.data[k]).filter(Boolean).join(" · ") || `#${rec.code}`, hint: r.hint(rec.data) as string | undefined }));
      }));
      return out.flat();
    },
  });

  const go = (href: string) => { onOpenChange(false); router.push(href); };
  const items = flatMenu(meta);
  const quick = items.filter((i) => i.isNew);
  const groups = [...new Set(items.filter((i) => !i.isNew).map((i) => i.group))];

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Buscar telas, ações, clientes, produtos, pedidos…" value={q} onValueChange={setQ} />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>Nada encontrado para “{q}”.</CommandEmpty>
        {quick.length > 0 && (
          <>
            <CommandGroup heading="Ações rápidas">
              {quick.map((a) => <CommandItem key={a.href} value={`ação ${a.label}`} onSelect={() => go(a.href)}><FilePlus2 /> {a.label}</CommandItem>)}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        {(records.data?.length ?? 0) > 0 && (
          <>
            {RECORDS.map((r) => {
              const rows = records.data!.filter((x) => x.resource === r.resource);
              if (!rows.length) return null;
              return (
                <CommandGroup key={r.resource} heading={r.group}>
                  {rows.map((x) => (
                    <CommandItem key={x.id} value={`${r.group} ${x.label} ${x.hint ?? ""} ${q}`} onSelect={() => go(`/app/erp/${r.resource}/${x.id}`)}>
                      <r.icon /> <span>{x.label}</span>{x.hint && <span className="ml-auto text-xs text-muted-foreground">{x.hint}</span>}
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
            <CommandSeparator />
          </>
        )}
        {groups.map((g) => (
          <CommandGroup key={g} heading={g}>
            {items.filter((i) => i.group === g && !i.isNew).map((i) => <CommandItem key={g + i.label} value={`${g} ${i.label}`} onSelect={() => go(i.href)}><Search /> {i.label}</CommandItem>)}
          </CommandGroup>
        ))}
        {(reports.data?.length ?? 0) > 0 && (
          <CommandGroup heading="Relatórios">
            {reports.data!.map((r) => <CommandItem key={r.key} value={`relatório ${r.category} ${r.title}`} onSelect={() => go("/app/relatorios")}><FileBarChart /> {r.title}<Badge variant="secondary" className="ml-auto">{r.category}</Badge></CommandItem>)}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
