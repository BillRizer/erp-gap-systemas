"use client";

import { Badge } from "@/components/ui/badge";
import { brl, fmtDate, fmtDoc, fmtDateTime, type Field, type Resource } from "@/lib/erp/api";

const TONE: Record<string, string> = {
  ok: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  bad: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  warn: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
};
const STATUS_TONE: Record<string, string> = {
  pago: "ok", quitado: "ok", faturado: "ok", autorizada: "ok", concluida: "ok", ativa: "ok", realizado: "ok", recebida: "ok", compensado: "ok", confirmado: "ok", aprovada: "ok",
  cancelado: "bad", cancelada: "bad", rejeitada: "bad", devolvido: "bad", vencido: "bad", atrasado: "bad",
  aberto: "warn", pendente: "warn", orcamento: "warn", agendado: "warn", rascunho: "warn", aguardando: "warn",
};

export function StatusBadge({ value, label }: { value: string; label: string }) {
  const tone = STATUS_TONE[value];
  return <Badge variant="outline" className={tone ? TONE[tone] : undefined}>{label}</Badge>;
}

export function CellValue({ field, value, labels, res }: { field: Field; value: any; labels: Record<string, string>; res: Resource }) {
  if (value === undefined || value === null || value === "") return <span className="text-muted-foreground">—</span>;
  switch (field.type) {
    case "money": return <>{brl(value)}</>;
    case "percent": return <>{Number(value).toLocaleString("pt-BR")}%</>;
    case "number": case "integer": return <>{Number(value).toLocaleString("pt-BR")}</>;
    case "date": return <>{fmtDate(value)}</>;
    case "datetime": return <>{fmtDateTime(value)}</>;
    case "cpfcnpj": case "cpf": case "cnpj": return <>{fmtDoc(value)}</>;
    case "bool": return <Badge variant={value ? "secondary" : "outline"}>{value ? "Sim" : "Não"}</Badge>;
    case "ref": return <>{labels[value] ?? "…"}</>;
    case "color": return <span className="inline-block size-4 rounded border align-middle" style={{ background: value }} />;
    case "multiselect": return <div className="flex flex-wrap gap-1">{(value as string[]).map((v) => <Badge key={v} variant="secondary">{field.options?.find((o) => o.value === v)?.label ?? v}</Badge>)}</div>;
    case "select": {
      const label = field.options?.find((o) => o.value === value)?.label ?? value;
      return res.status === field.key ? <StatusBadge value={String(value)} label={label} /> : <>{label}</>;
    }
    case "items": return <>{(value as unknown[]).length} item(ns)</>;
    default: return <span className="line-clamp-2">{String(value)}</span>;
  }
}
