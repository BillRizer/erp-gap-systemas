"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/erp/erp-page";
import { RefSelect } from "@/components/erp/ref-select";
import { errorMessage } from "@/components/erp/resource-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { brl, createRecord, listRecords } from "@/lib/erp/api";

interface Line { produto_id: string; nome: string; preco_unitario: number; quantidade: number }
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function PdvPage() {
  const qc = useQueryClient();
  const [caixaId, setCaixaId] = useState("");
  const [q, setQ] = useState("");
  const dq = useDebounce(q, 250);
  const [cart, setCart] = useState<Line[]>([]);
  const [desc, setDesc] = useState(0);
  const [cliente, setCliente] = useState<string | null>(null);
  const [pags, setPags] = useState<{ forma_pagamento_id: string; valor: number }[]>([]);

  const caixas = useQuery({ queryKey: ["erp", "pdv-caixas", "abertos"], queryFn: () => listRecords("pdv-caixas", { "f.status": "aberto", size: 50 }) });
  const formas = useQuery({ queryKey: ["erp", "formas-pagamento", "pdv"], queryFn: () => listRecords("formas-pagamento", { size: 100, active: "true" }) });
  const found = useQuery({ queryKey: ["erp", "produtos", "pdv", dq], queryFn: () => listRecords("produtos", { q: dq, size: 8, active: "true" }), enabled: dq.length >= 2 });

  const subtotal = useMemo(() => r2(cart.reduce((a, l) => a + l.quantidade * l.preco_unitario, 0)), [cart]);
  const total = r2(subtotal * (1 - desc / 100));
  const pago = r2(pags.reduce((a, p) => a + (Number(p.valor) || 0), 0));
  const troco = Math.max(0, r2(pago - total));

  const add = (p: { id: string; data: Record<string, any> }) => {
    setCart((s) => (s.some((l) => l.produto_id === p.id) ? s.map((l) => (l.produto_id === p.id ? { ...l, quantidade: l.quantidade + 1 } : l)) : [...s, { produto_id: p.id, nome: p.data.nome, preco_unitario: Number(p.data.preco_venda ?? 0), quantidade: 1 }]));
    setQ("");
  };
  const reset = () => { setCart([]); setPags([]); setDesc(0); setCliente(null); };
  const finish = useMutation({
    mutationFn: () => createRecord("pdv-vendas", {
      caixa_id: caixaId, cliente_id: cliente || undefined, desconto_pct: desc,
      itens: cart.map((l) => ({ produto_id: l.produto_id, quantidade: l.quantidade, preco_unitario: l.preco_unitario, desconto_pct: 0 })),
      pagamentos: pags.filter((p) => p.forma_pagamento_id && p.valor > 0),
    }),
    onSuccess: (r) => { toast.success(`Venda ${r.code} concluída${troco ? ` · troco ${brl(troco)}` : ""}`); reset(); qc.invalidateQueries({ queryKey: ["erp"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const abertos = caixas.data?.data ?? [];
  return (
    <div className="space-y-4">
      <PageHeader title="PDV" subtitle="Venda rápida no balcão. Cada venda baixa o estoque do depósito do caixa e registra o recebimento."
        actions={<Button asChild variant="outline"><Link href="/app/erp/pdv-caixas/new">Abrir caixa</Link></Button>} />
      <div className="max-w-sm space-y-1.5">
        <Label>Caixa</Label>
        <Select value={caixaId} onValueChange={setCaixaId}>
          <SelectTrigger><SelectValue placeholder={abertos.length ? "Selecione o caixa aberto" : "Nenhum caixa aberto"} /></SelectTrigger>
          <SelectContent>{abertos.map((c) => <SelectItem key={c.id} value={c.id}>{c.data.identificacao}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {caixaId && (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Itens</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <Input autoFocus placeholder="Buscar produto por nome, SKU ou código de barras…" value={q} onChange={(e) => setQ(e.target.value)} />
                {dq.length >= 2 && (found.data?.data.length ?? 0) > 0 && (
                  <div className="absolute z-10 mt-1 w-full rounded-md border bg-popover shadow-md">
                    {found.data!.data.map((p) => (
                      <button key={p.id} type="button" className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => add(p)}>
                        <span>{p.data.nome} <span className="text-muted-foreground">{p.data.sku}</span></span><span>{brl(p.data.preco_venda)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {cart.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Carrinho vazio</p>}
              {cart.map((l) => (
                <div key={l.produto_id} className="flex items-center gap-2 rounded-md border p-2 text-sm">
                  <div className="min-w-0 flex-1 truncate">{l.nome}</div>
                  <Button size="icon" variant="ghost" className="size-7" onClick={() => setCart((s) => s.map((x) => (x.produto_id === l.produto_id ? { ...x, quantidade: Math.max(1, x.quantidade - 1) } : x)))}><Minus className="size-3" /></Button>
                  <span className="w-8 text-center tabular-nums">{l.quantidade}</span>
                  <Button size="icon" variant="ghost" className="size-7" onClick={() => setCart((s) => s.map((x) => (x.produto_id === l.produto_id ? { ...x, quantidade: x.quantidade + 1 } : x)))}><Plus className="size-3" /></Button>
                  <div className="w-24 text-right tabular-nums">{brl(l.quantidade * l.preco_unitario)}</div>
                  <Button size="icon" variant="ghost" className="size-7" onClick={() => setCart((s) => s.filter((x) => x.produto_id !== l.produto_id))}><Trash2 className="size-3" /></Button>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Pagamento</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5"><Label>Cliente (opcional)</Label><RefSelect resource="pessoas" labelKeys={["nome"]} value={cliente} onChange={setCliente} /></div>
              <div className="space-y-1.5"><Label>Desconto (%)</Label><Input type="number" min={0} max={100} value={desc} onChange={(e) => setDesc(Math.min(100, Math.max(0, Number(e.target.value) || 0)))} /></div>
              <div className="flex justify-between text-sm"><span>Subtotal</span><span className="tabular-nums">{brl(subtotal)}</span></div>
              <div className="flex justify-between text-xl font-semibold"><span>Total</span><span className="tabular-nums">{brl(total)}</span></div>
              {pags.map((p, i) => (
                <div key={i} className="flex gap-2">
                  <Select value={p.forma_pagamento_id} onValueChange={(v) => setPags((s) => s.map((x, j) => (j === i ? { ...x, forma_pagamento_id: v } : x)))}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder="Forma" /></SelectTrigger>
                    <SelectContent>{(formas.data?.data ?? []).map((f) => <SelectItem key={f.id} value={f.id}>{f.data.nome}</SelectItem>)}</SelectContent>
                  </Select>
                  <Input type="number" min={0} step="0.01" className="w-28" value={p.valor || ""} onChange={(e) => setPags((s) => s.map((x, j) => (j === i ? { ...x, valor: Number(e.target.value) } : x)))} />
                  <Button size="icon" variant="ghost" onClick={() => setPags((s) => s.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => setPags((s) => [...s, { forma_pagamento_id: formas.data?.data[0]?.id ?? "", valor: Math.max(0, r2(total - pago)) }])}>Adicionar pagamento</Button>
              <div className="flex justify-between text-sm"><span>Pago</span><span className="tabular-nums">{brl(pago)}</span></div>
              <div className="flex justify-between text-sm"><span>Troco</span><span className="tabular-nums">{brl(troco)}</span></div>
              <Button className="w-full" size="lg" disabled={!cart.length || pago < total || finish.isPending} onClick={() => finish.mutate()}>{finish.isPending ? "Finalizando…" : "Finalizar venda"}</Button>
              <p className="text-xs text-muted-foreground">Cupom fiscal (NFC-e) ainda não é emitido: é uma venda interna.</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
