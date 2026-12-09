"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { brl } from "@/lib/erp/api";
import { getDashboard, opsKeys } from "@/lib/erp/ops";

function Kpi({ title, value, hint, href }: { title: string; value: string; hint?: string; href?: string }) {
  const body = (
    <Card className={href ? "transition-colors hover:bg-muted/40" : undefined}>
      <CardHeader className="pb-1"><CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle></CardHeader>
      <CardContent><div className="text-2xl font-semibold tabular-nums">{value}</div>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</CardContent>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Dashboard() {
  const q = useQuery({ queryKey: opsKeys.dashboard, queryFn: getDashboard, retry: false, refetchInterval: 60_000 });
  if (q.isLoading) return <Skeleton className="h-48 w-full" />;
  if (!q.data) return null;
  const d = q.data;
  const serie = (d.vendasUltimos30Dias as { dia: string; total: number }[]).map((x) => ({ ...x, label: x.dia.slice(8) + "/" + x.dia.slice(5, 7) }));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi title="Vendas faturadas no mês" value={brl(d.vendasMes.total)} hint={`${d.vendasMes.qtd} pedido(s)`} href="/app/painel/vendas" />
        <Kpi title="Pedidos em aberto" value={String(d.pedidosAbertos.qtd)} hint={brl(d.pedidosAbertos.total)} href="/app/erp/vendas?f.status=aberto" />
        <Kpi title="A receber" value={brl(d.receber.vencido + d.receber.proximos)} hint={`${brl(d.receber.vencido)} vencido · ${brl(d.receber.proximos)} em 7 dias`} href="/app/erp/lancamentos?f.tipo=receita&f.situacao=pendente" />
        <Kpi title="A pagar" value={brl(d.pagar.vencido + d.pagar.proximos)} hint={`${brl(d.pagar.vencido)} vencido · ${brl(d.pagar.proximos)} em 7 dias`} href="/app/erp/lancamentos?f.tipo=despesa&f.situacao=pendente" />
        <Kpi title="Saldo em contas" value={brl(d.saldoContas)} href="/app/erp/contas-bancarias" />
        <Kpi title="Produtos abaixo do mínimo" value={String(d.estoqueBaixo)} href="/app/erp/produtos" />
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Vendas faturadas — últimos 30 dias</CardTitle></CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serie}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval={4} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} width={70} fontSize={12} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
              <Tooltip formatter={(v: number) => brl(v)} labelFormatter={(l) => `Dia ${l}`} />
              <Bar dataKey="total" fill="var(--color-primary, hsl(var(--primary)))" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
