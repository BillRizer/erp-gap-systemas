"use client";

import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDateTime } from "@/lib/erp/api";
import { downloadJob, listJobs, opsKeys, type JobRow } from "@/lib/erp/ops";

const LABEL: Record<JobRow["status"], string> = { queued: "Na fila", running: "Processando", done: "Pronto", failed: "Falhou" };

/** Lista de processamentos assíncronos (worker). Atualiza sozinha enquanto houver job em andamento. */
export function JobsTable({ type, empty = "Nenhum processamento ainda." }: { type?: string; empty?: string }) {
  const q = useQuery({
    queryKey: opsKeys.jobs(type), queryFn: () => listJobs(type),
    refetchInterval: (query) => ((query.state.data ?? []).some((j) => j.status === "queued" || j.status === "running") ? 2000 : false),
  });
  const rows = q.data ?? [];
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader><TableRow><TableHead>Processamento</TableHead><TableHead>Solicitado em</TableHead><TableHead>Situação</TableHead><TableHead className="w-28" /></TableRow></TableHeader>
        <TableBody>
          {rows.length === 0 && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">{empty}</TableCell></TableRow>}
          {rows.map((j) => (
            <TableRow key={j.id}>
              <TableCell>{j.title}{j.error && <div className="text-xs text-muted-foreground">{j.error}</div>}</TableCell>
              <TableCell>{fmtDateTime(j.created_at)}</TableCell>
              <TableCell><Badge variant={j.status === "failed" ? "destructive" : j.status === "done" ? "default" : "secondary"}>{LABEL[j.status]}</Badge></TableCell>
              <TableCell>{j.status === "done" && j.result_name && <Button size="sm" variant="outline" onClick={() => downloadJob(j).catch((e) => toast.error(e.message))}><Download className="mr-1 size-4" />Baixar</Button>}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
