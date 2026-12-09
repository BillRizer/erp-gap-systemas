"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Field } from "@/lib/erp/api";
import { FieldInput, type FieldCtx } from "./field-input";

/** Editor de linhas (itens de pedido, preços, kit...). */
export function ItemsEditor({ field, value, onChange, ctx }: {
  field: Field; value: Record<string, any>[]; onChange: (v: Record<string, any>[]) => void; ctx: FieldCtx;
}) {
  const cols = (field.itemFields ?? []).filter((f) => !f.hidden);
  const set = (i: number, k: string, v: unknown) => onChange(value.map((r, idx) => (idx === i ? { ...r, [k]: v } : r)));
  const blank = () => Object.fromEntries(cols.filter((c) => c.default !== undefined).map((c) => [c.key, c.default]));
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>{cols.map((c) => <th key={c.key} className="px-2 py-1.5 font-medium">{c.label}{c.required && " *"}</th>)}<th className="w-10" /></tr>
          </thead>
          <tbody>
            {value.length === 0 && <tr><td colSpan={cols.length + 1} className="px-2 py-4 text-center text-muted-foreground">Nenhum item</td></tr>}
            {value.map((row, i) => (
              <tr key={i} className="border-t align-top">
                {cols.map((c) => (
                  <td key={c.key} className="min-w-32 px-2 py-1.5">
                    <FieldInput field={c} value={row[c.key]} onChange={(v) => set(i, c.key, v)} ctx={ctx} compact />
                  </td>
                ))}
                <td className="px-1 py-1.5">
                  {!ctx.disabled && <Button type="button" variant="ghost" size="icon" onClick={() => onChange(value.filter((_, x) => x !== i))} aria-label="Remover"><Trash2 className="size-4" /></Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!ctx.disabled && <Button type="button" variant="outline" size="sm" onClick={() => onChange([...value, blank()])}><Plus className="mr-1 size-4" />Adicionar item</Button>}
    </div>
  );
}
