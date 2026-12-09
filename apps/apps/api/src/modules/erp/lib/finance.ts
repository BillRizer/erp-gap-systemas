import type { EntityManager } from 'typeorm';

export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const r3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000;

/** Data de hoje em America/Sao_Paulo (YYYY-MM-DD). */
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function addMonths(date: string, months: number): string {
  const [y, m, dd] = date.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(dd, last));
  return target.toISOString().slice(0, 10);
}

/** Divide um total em N parcelas em centavos; a última absorve a diferença. */
export function splitInstallments(total: number, n: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  const parts = Array.from({ length: n }, () => base);
  parts[n - 1] += cents - base * n;
  return parts.map((c) => c / 100);
}

export async function getConfig(em: EntityManager, tenantId: string): Promise<Record<string, any>> {
  const [r] = await em.query(`SELECT data FROM erp_records WHERE tenant_id=$1 AND resource='config-erp' AND deleted_at IS NULL LIMIT 1`, [tenantId]);
  return r?.data ?? {};
}
