import { apiFetch, apiJson, ApiClientError } from "@/lib/api/client";

export interface ReportDef { key: string; title: string; category: string; description: string; params: { key: string; label: string }[] }
export interface JobRow { id: string; type: string; title: string; status: "queued" | "running" | "done" | "failed"; result_name: string | null; error: string | null; created_at: string; finished_at: string | null }

const post = <T,>(p: string, body?: unknown) => apiJson<T>(p, { method: "POST", body: JSON.stringify(body ?? {}) });

export const opsKeys = { dashboard: ["ops", "dashboard"] as const, painel: (f: string, t: string) => ["ops", "painel", f, t] as const, reports: ["ops", "reports"] as const, jobs: (type?: string) => ["ops", "jobs", type ?? "all"] as const };
export const getDashboard = () => apiJson<any>("/ops/dashboard");
export const getPainel = (from: string, to: string) => apiJson<any>(`/ops/painel/vendas?from=${from}&to=${to}`);
export const getReports = () => apiJson<ReportDef[]>("/ops/relatorios");
export const runReport = (key: string, body: { from?: string; to?: string; deposito_id?: string; formato: "xlsx" | "csv" }) => post<{ id: string }>(`/ops/relatorios/${key}`, body);
export const runBackup = () => post<{ id: string }>("/ops/backup");
export const runLabels = (produtos: { produto_id: string; copias: number }[], modelo: "gondola" | "pequena") => post<{ id: string }>("/ops/etiquetas", { produtos, modelo });
export const listJobs = (type?: string) => apiJson<JobRow[]>(`/ops/jobs${type ? `?type=${type}` : ""}`);

async function upload<T>(path: string, form: FormData): Promise<T> {
  const res = await apiFetch(path, { method: "POST", body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiClientError(typeof body.message === "string" ? body.message : "Falha no envio", res.status, body);
  return body as T;
}
export const uploadOfx = (file: File, contaId: string) => { const f = new FormData(); f.append("file", file); f.append("conta_id", contaId); return upload<{ id: string }>("/ops/ofx", f); };
export const uploadCert = (file: File, senha: string) => { const f = new FormData(); f.append("file", file); f.append("senha", senha); return upload<{ titular: string; cnpj: string | null; validade: string }>("/ops/fiscal/certificado", f); };

/** Baixa o arquivo gerado por um job (cookie de sessão vai junto). */
export async function downloadJob(job: { id: string; result_name: string | null }) {
  const res = await apiFetch(`/ops/jobs/${job.id}/download`);
  if (!res.ok) throw new Error("Arquivo indisponível");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url; a.download = job.result_name ?? "arquivo"; a.click();
  URL.revokeObjectURL(url);
}
