"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/erp/erp-page";
import { JobsTable } from "@/components/erp/jobs-table";
import { RefSelect } from "@/components/erp/ref-select";
import { errorMessage } from "@/components/erp/resource-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getRecord, erpKeys } from "@/lib/erp/api";
import { runLabels } from "@/lib/erp/ops";

interface Line { id: string; copias: number }

export default function LabelsPage() {
  const qc = useQueryClient();
  const [lines, setLines] = useState<Line[]>([]);
  const [modelo, setModelo] = useState<"gondola" | "pequena">("gondola");
  const [pick, setPick] = useState<string | null>(null);
  const run = useMutation({
    mutationFn: () => runLabels(lines.map((l) => ({ produto_id: l.id, copias: l.copias })), modelo),
    onSuccess: () => { toast.success("Etiquetas solicitadas. Baixe o PDF abaixo quando estiver pronto."); qc.invalidateQueries({ queryKey: ["ops", "jobs"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const add = (id: string | null) => { if (id && !lines.some((l) => l.id === id)) setLines((s) => [...s, { id, copias: 1 }]); setPick(null); };
  return (
    <div className="space-y-4">
      <PageHeader title="Etiquetas de produtos" subtitle="Nome, preço e QR do GTIN/SKU. Gondola: A4 3×8 · Pequena: 50×30 mm." />
      <div className="grid max-w-2xl gap-4">
        <div className="space-y-1.5"><Label>Adicionar produto</Label><RefSelect resource="produtos" labelKeys={["nome"]} value={pick} onChange={add} /></div>
        {lines.map((l) => <LineRow key={l.id} line={l} onChange={(c) => setLines((s) => s.map((x) => (x.id === l.id ? { ...x, copias: c } : x)))} onRemove={() => setLines((s) => s.filter((x) => x.id !== l.id))} />)}
        <div className="flex items-end gap-3">
          <div className="space-y-1.5"><Label>Modelo</Label>
            <Select value={modelo} onValueChange={(v) => setModelo(v as typeof modelo)}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="gondola">Gôndola (A4)</SelectItem><SelectItem value="pequena">Pequena 50×30</SelectItem></SelectContent></Select></div>
          <Button disabled={!lines.length || run.isPending} onClick={() => run.mutate()}>Gerar PDF</Button>
        </div>
      </div>
      <h2 className="text-lg font-medium">Gerações</h2>
      <JobsTable type="labels" empty="Nenhuma etiqueta gerada ainda." />
    </div>
  );
}

function LineRow({ line, onChange, onRemove }: { line: Line; onChange: (c: number) => void; onRemove: () => void }) {
  const p = useQuery({ queryKey: erpKeys.one("produtos", line.id), queryFn: () => getRecord("produtos", line.id) });
  return (
    <div className="flex items-center gap-3 rounded-md border p-2">
      <div className="flex-1 text-sm">{p.data?.data.nome ?? "…"}</div>
      <Input type="number" min={1} max={500} value={line.copias} onChange={(e) => onChange(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} className="w-24" />
      <Button variant="ghost" size="sm" onClick={onRemove}>Remover</Button>
    </div>
  );
}
