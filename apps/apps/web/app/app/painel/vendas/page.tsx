"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/erp/erp-page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { brl } from "@/lib/erp/api";
import { getPainel, opsKeys } from "@/lib/erp/ops";

const iso = (d: Date) => d.toLocaleDateString("en-CA");

export default function PainelVendas() {
  const [from, setFrom] = useState(() => iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [to, setTo] = useState(() => iso(new Date()));
  const q = useQuery({ queryKey: opsKeys.painel(from, to), queryFn: () => getPainel(from, to), enabled: !!from && !!to && from <= to });
  const d = q.data;
  return (
    <div className="space-y-4">
      <PageHeader title="Painel de Vendas" subtitle="Pedidos faturados no período." />
      <div className="flex flex-wrap gap-3">
        <div className="space-y-1.5"><Label>De</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" /></div>
        <div className="space-y-1.5"><Label>Até</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" /></div>
      </div>
      {q.isLoading || !d ? <Skeleton className="h-40 w-full" /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card><CardHeader className="pb-1"><CardTitle className="text-sm text-muted-foreground">Total faturado</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{brl(d.total)}</CardContent></Card>
            <Card><CardHeader className="pb-1"><CardTitle className="text-sm text-muted-foreground">Pedidos</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{d.qtd}</CardContent></Card>
            <Card><CardHeader className="pb-1"><CardTitle className="text-sm text-muted-foreground">Ticket médio</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{brl(d.ticketMedio)}</CardContent></Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><CardTitle className="text-base">Por vendedor</CardTitle></CardHeader><CardContent>
              <Table><TableHeader><TableRow><TableHead>Vendedor</TableHead><TableHead className="text-right">Pedidos</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
                <TableBody>{d.vendedores.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">Sem vendas no período</TableCell></TableRow>}
                  {d.vendedores.map((v: any) => <TableRow key={v.vendedor}><TableCell>{v.vendedor}</TableCell><TableCell className="text-right">{v.qtd}</TableCell><TableCell className="text-right">{brl(v.total)}</TableCell></TableRow>)}</TableBody></Table>
            </CardContent></Card>
            <Card><CardHeader><CardTitle className="text-base">Produtos mais vendidos</CardTitle></CardHeader><CardContent>
              <Table><TableHeader><TableRow><TableHead>Produto</TableHead><TableHead className="text-right">Qtd.</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
                <TableBody>{d.produtos.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">Sem vendas no período</TableCell></TableRow>}
                  {d.produtos.map((p: any) => <TableRow key={p.produto}><TableCell>{p.produto}</TableCell><TableCell className="text-right">{Number(p.quantidade).toLocaleString("pt-BR")}</TableCell><TableCell className="text-right">{brl(p.total)}</TableCell></TableRow>)}</TableBody></Table>
            </CardContent></Card>
          </div>
        </>
      )}
    </div>
  );
}
