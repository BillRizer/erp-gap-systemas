"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/erp/erp-page";
import { JobsTable } from "@/components/erp/jobs-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/components/erp/resource-form";
import { getReports, opsKeys, runReport, type ReportDef } from "@/lib/erp/ops";

const iso = (d: Date) => d.toLocaleDateString("en-CA");

export default function ReportsPage() {
  const qc = useQueryClient();
  const reports = useQuery({ queryKey: opsKeys.reports, queryFn: getReports });
  const [from, setFrom] = useState(() => iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [to, setTo] = useState(() => iso(new Date()));
  const run = useMutation({
    mutationFn: ({ r, formato }: { r: ReportDef; formato: "xlsx" | "csv" }) => runReport(r.key, { from, to, formato }),
    onSuccess: () => { toast.success("Relatório solicitado. Ele aparece abaixo quando estiver pronto."); qc.invalidateQueries({ queryKey: ["ops", "jobs"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (reports.isLoading) return <Skeleton className="h-64 w-full" />;
  if (reports.error) return <p className="text-muted-foreground">Seu perfil ou sua empresa não tem acesso aos relatórios.</p>;
  const groups = Object.entries(Object.groupBy(reports.data ?? [], (r) => r.category));
  return (
    <div className="space-y-6">
      <PageHeader title="Relatórios" subtitle="Gerados em segundo plano; baixe quando estiverem prontos." />
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5"><Label>De</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" /></div>
        <div className="space-y-1.5"><Label>Até</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" /></div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map(([cat, list]) => (
          <Card key={cat}>
            <CardHeader className="pb-2"><CardTitle className="text-base">{cat}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {list!.map((r) => (
                <div key={r.key} className="flex items-start justify-between gap-2">
                  <div><div className="text-sm font-medium">{r.title}</div><div className="text-xs text-muted-foreground">{r.description}</div></div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="outline" disabled={run.isPending} onClick={() => run.mutate({ r, formato: "xlsx" })}>XLSX</Button>
                    <Button size="sm" variant="ghost" disabled={run.isPending} onClick={() => run.mutate({ r, formato: "csv" })}>CSV</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
      <div><h2 className="mb-2 text-lg font-medium">Downloads</h2><JobsTable type="report" empty="Nenhum relatório gerado ainda." /></div>
    </div>
  );
}
