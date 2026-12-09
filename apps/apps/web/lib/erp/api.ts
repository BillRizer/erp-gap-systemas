import { apiJson } from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/types";

export type FieldType =
  | "text" | "textarea" | "email" | "phone" | "cep" | "color" | "cpfcnpj" | "cnpj" | "cpf"
  | "number" | "integer" | "money" | "percent" | "date" | "datetime" | "bool"
  | "select" | "multiselect" | "ref" | "items" | "json";

export interface Option { value: string; label: string }
export interface Field {
  key: string; label: string; type: FieldType; required?: boolean; options?: Option[]; ref?: string;
  itemFields?: Field[]; default?: unknown; section?: string; span?: 1 | 2 | 3 | 4; help?: string;
  readOnly?: boolean; hidden?: boolean; filter?: boolean;
}
export interface ResourceAction { key: string; label: string; confirm?: string; when?: { field: string; in: string[] }; danger?: boolean; inputs?: Field[]; prefill?: Record<string, { from: string; pick: string[] }> }
export interface Resource {
  key: string; title: string; singular: string; module: string; fields: Field[]; columns: string[];
  search: string[]; status?: string; actions?: ResourceAction[]; simple?: boolean; readOnly?: boolean;
  canWrite: boolean; defaultSort?: string; singleton?: boolean; source?: "audit"; label?: string | string[];
}
export interface MenuItem { label: string; resource?: string; href?: string; newOf?: string; query?: string }
export interface MenuGroup { id: string; label: string; icon: string; module: string; items: MenuItem[] }
export interface ErpMeta { menu: MenuGroup[]; modules: { slug: string; name: string }[]; resources: Record<string, Resource> }

export interface ErpRecord {
  id: string; code: number; active: boolean; createdAt: string; updatedAt: string;
  data: Record<string, any>; computed: Record<string, any>; locked: string | null; labels?: Record<string, string>;
}
export interface ErpList { data: ErpRecord[]; labels: Record<string, string>; meta: PaginationMeta }

export const erpKeys = {
  meta: ["erp", "meta"] as const,
  list: (r: string, p: unknown) => ["erp", r, "list", p] as const,
  one: (r: string, id: string) => ["erp", r, "one", id] as const,
  all: (r: string) => ["erp", r] as const,
};

const qs = (p: Record<string, unknown>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== "" && v !== null) u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
};

export const fetchMeta = () => apiJson<ErpMeta>("/erp/meta");
export const listRecords = (r: string, p: Record<string, unknown>) => apiJson<ErpList>(`/erp/${r}${qs(p)}`);
export const getRecord = (r: string, id: string) => apiJson<ErpRecord>(`/erp/${r}/${id}`);
export const getSingleton = (r: string) => apiJson<ErpRecord>(`/erp/${r}/singleton`);
export const saveSingleton = (r: string, data: unknown) => apiJson<ErpRecord>(`/erp/${r}/singleton`, { method: "PUT", body: JSON.stringify(data) });
export const createRecord = (r: string, data: unknown) => apiJson<ErpRecord>(`/erp/${r}`, { method: "POST", body: JSON.stringify(data) });
export const updateRecord = (r: string, id: string, data: unknown) => apiJson<ErpRecord>(`/erp/${r}/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteRecord = (r: string, id: string) => apiJson<{ ok: boolean }>(`/erp/${r}/${id}`, { method: "DELETE" });
export const setRecordActive = (r: string, id: string, active: boolean) => apiJson(`/erp/${r}/${id}/active`, { method: "PUT", body: JSON.stringify({ active }) });
export const runRecordAction = (r: string, id: string, a: string, body: unknown = {}) => apiJson<Record<string, any>>(`/erp/${r}/${id}/actions/${a}`, { method: "POST", body: JSON.stringify(body) });

// ---------- formatação ----------
export const brl = (n: unknown) => Number(n ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDate = (s?: string) => (s ? s.slice(0, 10).split("-").reverse().join("/") : "");
export const fmtDateTime = (s?: string) => (s ? new Date(s).toLocaleString("pt-BR") : "");
export const fmtDoc = (s?: string) => {
  const d = (s ?? "").replace(/\D/g, "");
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return s ?? "";
};
