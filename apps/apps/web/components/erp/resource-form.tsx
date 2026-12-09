"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ApiClientError } from "@/lib/api/client";
import { createRecord, erpKeys, runRecordAction, updateRecord, type ErpMeta, type ErpRecord, type Field, type Resource, type ResourceAction } from "@/lib/erp/api";
import { FieldInput, type FieldCtx } from "./field-input";
import { ActionDialog } from "./action-dialog";

const SPAN: Record<number, string> = { 1: "md:col-span-1", 2: "md:col-span-2", 3: "md:col-span-3", 4: "md:col-span-4" };

function initial(res: Resource, rec?: ErpRecord, defaults?: Record<string, any>): Record<string, any> {
  const d: Record<string, any> = {};
  for (const f of res.fields) d[f.key] = rec ? rec.data[f.key] : f.default;
  if (!rec && f_today(res)) for (const f of res.fields) if (f.type === "date" && f.required && d[f.key] === undefined && (f.key === "data" || f.key.startsWith("data_"))) d[f.key] = new Date().toLocaleDateString("en-CA");
  return { ...d, ...(rec ? {} : defaults) };
}

const f_today = (_r: Resource) => true;

export function errorMessage(e: unknown): string {
  if (e instanceof ApiClientError) return e.message;
  return e instanceof Error ? e.message : "Erro inesperado";
}

export function ResourceForm({ res, meta, record, onSaved, onCancel, defaults, saveFn }: {
  res: Resource; meta: ErpMeta; record?: ErpRecord; onSaved: (r: ErpRecord) => void; onCancel?: () => void;
  defaults?: Record<string, any>; saveFn?: (data: Record<string, any>) => Promise<ErpRecord>;
}) {
  const [dialogAction, setDialogAction] = useState<ResourceAction | null>(null);
  const qc = useQueryClient();
  const [values, setValues] = useState(() => initial(res, record, defaults));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const locked = record?.locked ?? null;
  const readOnly = !res.canWrite || !!locked;
  const ctx: FieldCtx = { resources: meta.resources, labels: record?.labels ?? {}, disabled: readOnly };

  const sections = useMemo(() => {
    const m = new Map<string, Field[]>();
    for (const f of res.fields.filter((x) => !x.hidden && !x.readOnly)) {
      const s = f.section ?? "Dados";
      m.set(s, [...(m.get(s) ?? []), f]);
    }
    return [...m.entries()];
  }, [res]);

  const save = useMutation({
    mutationFn: () => {
      const clean = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === "" ? null : v]));
      if (saveFn) return saveFn(clean);
      return record ? updateRecord(res.key, record.id, clean) : createRecord(res.key, clean);
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: erpKeys.all(res.key) });
      toast.success(record ? "Alterações salvas" : `${res.singular} criado`);
      onSaved(r);
    },
    onError: (e) => {
      const body = e instanceof ApiClientError ? (e.body as { errors?: { field: string; message: string }[] }) : undefined;
      setErrors(Object.fromEntries((body?.errors ?? []).map((x) => [x.field.split(".")[0], x.message])));
      toast.error(errorMessage(e));
    },
  });

  const act = useMutation({
    mutationFn: (key: string) => runRecordAction(res.key, record!.id, key),
    onSuccess: () => { qc.invalidateQueries({ queryKey: erpKeys.all(res.key) }); toast.success("Ação executada"); onSaved(record!); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const actions = (res.actions ?? []).filter((a) => record && (!a.when || a.when.in.includes(record.data[a.when.field])));

  return (
    <form onSubmit={(e) => { e.preventDefault(); setErrors({}); save.mutate(); }} className="space-y-6">
      {locked && <div className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm"><Lock className="size-4" />{locked}</div>}
      {sections.map(([title, fields]) => (
        <section key={title} className="space-y-3">
          {sections.length > 1 && <h3 className="border-b pb-1 text-sm font-semibold text-muted-foreground">{title}</h3>}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            {fields.map((f) => (
              <div key={f.key} className={`space-y-1.5 ${SPAN[f.type === "items" ? 4 : f.span ?? 1]}`}>
                {f.type !== "bool" && <Label>{f.label}{f.required && <span className="text-destructive"> *</span>}</Label>}
                {f.type === "bool" && <Label>{f.label}</Label>}
                <FieldInput field={f} value={values[f.key]} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} ctx={ctx} />
                {errors[f.key] && <p className="text-xs text-destructive">{errors[f.key]}</p>}
              </div>
            ))}
          </div>
        </section>
      ))}
      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        {!readOnly && <Button type="submit" disabled={save.isPending}>{save.isPending ? "Salvando…" : "Salvar"}</Button>}
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>{readOnly ? "Voltar" : "Cancelar"}</Button>}
        {res.canWrite && actions.map((a) => (
          <Button key={a.key} type="button" variant={a.danger ? "destructive" : "secondary"} disabled={act.isPending}
            onClick={() => { if (a.inputs?.length) setDialogAction(a); else if (!a.confirm || window.confirm(a.confirm)) act.mutate(a.key); }}>{a.label}</Button>
        ))}
      </div>
      {dialogAction && record && <ActionDialog res={res} meta={meta} record={record} action={dialogAction} onClose={() => setDialogAction(null)} onDone={() => { setDialogAction(null); onSaved(record); }} />}
    </form>
  );
}
