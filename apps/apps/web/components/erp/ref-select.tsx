"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { erpKeys, getRecord, listRecords, type ErpRecord } from "@/lib/erp/api";
import { useDebounce } from "@/hooks/use-debounce";

/** Label de um registro conforme `label` do recurso (aproximação no cliente: usa labels vindos da API quando houver). */
export function recordLabel(rec: ErpRecord, keys: string[]): string {
  const parts = keys.map((k) => rec.data[k]).filter((v) => v !== undefined && v !== null && v !== "");
  return parts.length ? parts.join(" · ") : `#${rec.code}`;
}

export function RefSelect({ resource, value, onChange, disabled, labels, labelKeys }: {
  resource: string; value?: string | null; onChange: (v: string | null) => void; disabled?: boolean;
  labels?: Record<string, string>; labelKeys: string[];
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const dq = useDebounce(q, 250);
  const list = useQuery({ queryKey: erpKeys.list(resource, { q: dq, size: 20, ref: true }), queryFn: () => listRecords(resource, { q: dq, size: 20, active: "true" }), enabled: open });
  const current = useQuery({ queryKey: erpKeys.one(resource, value ?? ""), queryFn: () => getRecord(resource, value!), enabled: !!value && !labels?.[value] });
  const shown = value ? labels?.[value] ?? (current.data ? recordLabel(current.data, labelKeys) : "…") : "";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="flex gap-1">
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" role="combobox" disabled={disabled} className={cn("w-full justify-between font-normal", !value && "text-muted-foreground")}>
            <span className="truncate">{shown || "Selecione…"}</span>
            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        {value && !disabled && (
          <Button type="button" variant="ghost" size="icon" onClick={() => onChange(null)} aria-label="Limpar"><X className="size-4" /></Button>
        )}
      </div>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-72 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Buscar…" value={q} onValueChange={setQ} />
          <CommandList>
            <CommandEmpty>{list.isLoading ? "Carregando…" : "Nada encontrado"}</CommandEmpty>
            <CommandGroup>
              {list.data?.data.map((r) => (
                <CommandItem key={r.id} value={r.id} onSelect={() => { onChange(r.id); setOpen(false); }}>
                  <Check className={cn("mr-2 size-4", value === r.id ? "opacity-100" : "opacity-0")} />
                  {recordLabel(r, labelKeys)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
