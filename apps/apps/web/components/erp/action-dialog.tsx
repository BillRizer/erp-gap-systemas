"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { erpKeys, runRecordAction, type ErpMeta, type ErpRecord, type Resource, type ResourceAction } from "@/lib/erp/api";
import { FieldInput } from "./field-input";
import { errorMessage } from "./resource-form";

/** Pede os dados de uma ação (ex.: conta da quitação) e executa. */
export function ActionDialog({ res, meta, record, action, onClose, onDone }: {
  res: Resource; meta: ErpMeta; record: ErpRecord; action: ResourceAction; onClose: () => void; onDone: (r: Record<string, any>) => void;
}) {
  const qc = useQueryClient();
  const [values, setValues] = useState<Record<string, any>>(() => {
    const v: Record<string, any> = {};
    for (const f of action.inputs ?? []) v[f.key] = f.default ?? record.data[f.key];
    for (const [k, p] of Object.entries(action.prefill ?? {})) {
      v[k] = ((record.data[p.from] as Record<string, any>[]) ?? []).map((row) => Object.fromEntries(p.pick.map((x) => [x, row[x]])));
    }
    return v;
  });
  const run = useMutation({
    mutationFn: () => runRecordAction(res.key, record.id, action.key, Object.fromEntries(Object.entries(values).filter(([, x]) => x !== "" && x !== null && x !== undefined))),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: erpKeys.all(res.key) }); toast.success(`${action.label}: concluído`); onDone(r); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{action.label}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          {action.inputs?.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <Label>{f.label}{f.required && <span className="text-destructive"> *</span>}</Label>
              <FieldInput field={f} value={values[f.key]} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} ctx={{ resources: meta.resources, labels: record.labels ?? {} }} />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={run.isPending} onClick={() => run.mutate()}>{run.isPending ? "Executando…" : "Confirmar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
