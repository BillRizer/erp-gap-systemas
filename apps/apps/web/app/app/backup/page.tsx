"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/erp/erp-page";
import { JobsTable } from "@/components/erp/jobs-table";
import { errorMessage } from "@/components/erp/resource-form";
import { Button } from "@/components/ui/button";
import { runBackup } from "@/lib/erp/ops";

export default function BackupPage() {
  const qc = useQueryClient();
  const run = useMutation({
    mutationFn: runBackup,
    onSuccess: () => { toast.success("Backup solicitado."); qc.invalidateQueries({ queryKey: ["ops", "jobs"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Backup" subtitle="Cópia completa dos dados da empresa (JSON compactado). Não inclui certificado digital nem credenciais de integrações." actions={<Button disabled={run.isPending} onClick={() => run.mutate()}>Gerar backup agora</Button>} />
      <JobsTable type="backup" empty="Nenhum backup gerado ainda." />
    </div>
  );
}
