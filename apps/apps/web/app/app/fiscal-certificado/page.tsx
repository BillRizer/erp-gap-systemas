"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/erp/erp-page";
import { errorMessage } from "@/components/erp/resource-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadCert } from "@/lib/erp/ops";

export default function CertPage() {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [senha, setSenha] = useState("");
  const send = useMutation({
    mutationFn: () => uploadCert(file!, senha),
    onSuccess: (r) => { toast.success(`Certificado de ${r.titular} salvo (válido até ${r.validade.split("-").reverse().join("/")})`); setFile(null); setSenha(""); qc.invalidateQueries({ queryKey: ["erp", "config-fiscal"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Certificado digital A1" subtitle="Arquivo .pfx/.p12 da empresa emitente. É guardado criptografado (AES-256-GCM); a senha não é exibida novamente." />
      <div className="grid max-w-md gap-4">
        <div className="space-y-1.5"><Label>Arquivo do certificado</Label><Input type="file" accept=".pfx,.p12" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
        <div className="space-y-1.5"><Label>Senha</Label><Input type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
        <div><Button disabled={!file || !senha || send.isPending} onClick={() => send.mutate()}>Enviar certificado</Button></div>
      </div>
    </div>
  );
}
