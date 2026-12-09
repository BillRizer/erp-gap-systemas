"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Field, Resource } from "@/lib/erp/api";
import { RefSelect } from "./ref-select";
import { ItemsEditor } from "./items-editor";

export interface FieldCtx {
  resources: Record<string, Resource>;
  labels: Record<string, string>;
  disabled?: boolean;
}

const NONE = "__none__";

export function labelKeysOf(res: Resource | undefined): string[] {
  // o servidor expõe `label` no recurso; fallback: primeira coluna
  const l = (res as unknown as { label?: string | string[] })?.label;
  return Array.isArray(l) ? l : l ? [l] : res?.columns.slice(0, 1) ?? [];
}

export function FieldInput({ field, value, onChange, ctx, compact }: {
  field: Field; value: any; onChange: (v: any) => void; ctx: FieldCtx; compact?: boolean;
}) {
  const disabled = ctx.disabled || field.readOnly;
  const v = value ?? "";
  const inputCls = compact ? "h-8" : undefined;
  switch (field.type) {
    case "textarea":
      return <Textarea value={v} disabled={disabled} rows={3} onChange={(e) => onChange(e.target.value)} />;
    case "bool":
      return (
        <label className="flex h-9 items-center gap-2 text-sm">
          <Checkbox checked={!!value} disabled={disabled} onCheckedChange={(c) => onChange(c === true)} />
          <span className="text-muted-foreground">{field.help ?? "Sim"}</span>
        </label>
      );
    case "select":
      return (
        <Select value={value ? String(value) : NONE} disabled={disabled} onValueChange={(x) => onChange(x === NONE ? null : x)}>
          <SelectTrigger className={cn("w-full", inputCls)}><SelectValue placeholder="Selecione…" /></SelectTrigger>
          <SelectContent>
            {!field.required && <SelectItem value={NONE}>—</SelectItem>}
            {field.options?.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      );
    case "multiselect": {
      const cur: string[] = Array.isArray(value) ? value : [];
      return (
        <div className="flex flex-wrap gap-1.5">
          {field.options?.map((o) => {
            const on = cur.includes(o.value);
            return (
              <Badge key={o.value} variant={on ? "default" : "outline"} className={cn("cursor-pointer select-none", disabled && "pointer-events-none opacity-60")}
                onClick={() => onChange(on ? cur.filter((x) => x !== o.value) : [...cur, o.value])}>{o.label}</Badge>
            );
          })}
        </div>
      );
    }
    case "ref": {
      const res = ctx.resources[field.ref!];
      return <RefSelect resource={field.ref!} value={value} onChange={onChange} disabled={disabled} labels={ctx.labels} labelKeys={labelKeysOf(res)} />;
    }
    case "items":
      return <ItemsEditor field={field} value={Array.isArray(value) ? value : []} onChange={onChange} ctx={ctx} />;
    case "number": case "integer": case "money": case "percent":
      return (
        <Input className={inputCls} type="number" inputMode="decimal" disabled={disabled} value={v}
          step={field.type === "integer" ? 1 : field.type === "number" ? "any" : 0.01}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />
      );
    case "date": return <Input className={inputCls} type="date" disabled={disabled} value={v} onChange={(e) => onChange(e.target.value || null)} />;
    case "datetime": return <Input className={inputCls} type="datetime-local" disabled={disabled} value={String(v).slice(0, 16)} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)} />;
    case "color": return <Input className={cn(inputCls, "w-20 p-1")} type="color" disabled={disabled} value={v || "#6366f1"} onChange={(e) => onChange(e.target.value)} />;
    case "email": return <Input className={inputCls} type="email" disabled={disabled} value={v} onChange={(e) => onChange(e.target.value)} />;
    default:
      return <Input className={inputCls} disabled={disabled} value={v} onChange={(e) => onChange(e.target.value)} />;
  }
}
