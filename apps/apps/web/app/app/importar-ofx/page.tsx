"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader, useErpMeta } from "@/components/erp/erp-page";
import { JobsTable } from "@/components/erp/jobs-table";
import { RefSelect } from "@/components/erp/ref-select";
import { errorMessage } from "@/components/erp/resource-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadOfx } from "@/lib/erp/ops";

export default function OfxPage() {
  const qc = useQueryClient();
  const meta = useErpMeta();
  const [conta, setConta] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const send = useMutation({
    mutationFn: () => uploadOfx(file!, conta),
    onSuccess: () => { toast.success("Arquivo enviado. A importação roda em segundo plano."); setFile(null); qc.invalidateQueries({ queryKey: ["ops", "jobs"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Importar extrato (OFX)" subtitle="Os lançamentos importados ficam em Financeiro › Extrato importado para conciliação. Itens repetidos (mesmo ID) são ignorados." />
      <div className="grid max-w-xl gap-4">
        <div className="space-y-1.5"><Label>Conta bancária</Label>{meta.data?.resources["contas-bancarias"] && <RefSelect resource="contas-bancarias" labelKeys={[meta.data.resources["contas-bancarias"].label ?? "nome"].flat() as string[]} value={conta} onChange={(v) => setConta(v ?? "")} />}</div>
        <div className="space-y-1.5"><Label>Arquivo OFX</Label><Input type="file" accept=".ofx,.OFX" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
        <div><Button disabled={!file || !conta || send.isPending} onClick={() => send.mutate()}>Importar</Button></div>
      </div>
      <h2 className="text-lg font-medium">Importações</h2>
      <JobsTable type="ofx-import" empty="Nenhuma importação ainda." />
    </div>
  );
}
