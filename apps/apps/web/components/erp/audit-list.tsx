"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebounce } from "@/hooks/use-debounce";
import { fmtDateTime, listRecords, type Resource } from "@/lib/erp/api";

export function AuditList({ res }: { res: Resource }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounce(q, 300);
  const query = useQuery({ queryKey: ["erp", res.key, "audit", dq, page], queryFn: () => listRecords(res.key, { q: dq, page, size: 30 }), placeholderData: keepPreviousData });
  const rows = (query.data?.data ?? []) as unknown as { id: number; resource: string; action: string; summary: string; created_at: string; usuario: string }[];
  return (
    <div className="space-y-4">
      <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Buscar nos logs…" />
      <div className="rounded-md border">
        <Table>
          <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Usuário</TableHead><TableHead>Tela</TableHead><TableHead>Ação</TableHead><TableHead>Registro</TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">Sem registros</TableCell></TableRow>}
            {rows.map((r) => (
              <TableRow key={r.id}><TableCell>{fmtDateTime(r.created_at)}</TableCell><TableCell>{r.usuario ?? "—"}</TableCell><TableCell>{r.resource}</TableCell><TableCell>{r.action}</TableCell><TableCell>{r.summary}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination meta={query.data?.meta} onPageChange={setPage} />
    </div>
  );
}
