import type { EntityManager } from 'typeorm';

export async function saldo(em: EntityManager, tenantId: string, produtoId: string, depositoId?: string): Promise<number> {
  const args: unknown[] = [tenantId, produtoId];
  let extra = '';
  if (depositoId) { args.push(depositoId); extra = `AND data->>'deposito_id' = $3`; }
  const [r] = await em.query(
    `SELECT COALESCE(SUM((data->>'qtd_assinada')::numeric),0)::float8 AS s FROM erp_records
     WHERE tenant_id=$1 AND resource='movimentacoes' AND deleted_at IS NULL AND data->>'produto_id'=$2 ${extra}`, args);
  return Number(r.s);
}

export async function reservado(em: EntityManager, tenantId: string, produtoId: string, depositoId?: string): Promise<number> {
  const args: unknown[] = [tenantId, produtoId];
  let extra = '';
  if (depositoId) { args.push(depositoId); extra = `AND data->>'deposito_id' = $3`; }
  const [r] = await em.query(
    `SELECT COALESCE(SUM((data->>'quantidade')::numeric),0)::float8 AS s FROM erp_records
     WHERE tenant_id=$1 AND resource='reservas' AND deleted_at IS NULL AND data->>'status'='ativa'
       AND (data->>'validade' IS NULL OR data->>'validade' >= to_char(now(),'YYYY-MM-DD'))
       AND data->>'produto_id'=$2 ${extra}`, args);
  return Number(r.s);
}

/** Saldos em lote para listagens: { produtoId: { saldo, reservado } } */
export async function saldosEmLote(em: EntityManager, tenantId: string, ids: string[]) {
  const out: Record<string, { estoque: number; reservado: number; disponivel: number }> = {};
  for (const id of ids) out[id] = { estoque: 0, reservado: 0, disponivel: 0 };
  if (!ids.length) return out;
  const s: { pid: string; s: number }[] = await em.query(
    `SELECT data->>'produto_id' pid, SUM((data->>'qtd_assinada')::numeric)::float8 s FROM erp_records
     WHERE tenant_id=$1 AND resource='movimentacoes' AND deleted_at IS NULL AND data->>'produto_id' = ANY($2) GROUP BY 1`, [tenantId, ids]);
  const r: { pid: string; s: number }[] = await em.query(
    `SELECT data->>'produto_id' pid, SUM((data->>'quantidade')::numeric)::float8 s FROM erp_records
     WHERE tenant_id=$1 AND resource='reservas' AND deleted_at IS NULL AND data->>'status'='ativa' AND data->>'produto_id' = ANY($2) GROUP BY 1`, [tenantId, ids]);
  for (const x of s) out[x.pid].estoque = Number(x.s);
  for (const x of r) out[x.pid].reservado = Number(x.s);
  for (const id of ids) out[id].disponivel = out[id].estoque - out[id].reservado;
  return out;
}

/** Permite saldo negativo? (Configurações do ERP) */
export async function permiteNegativo(em: EntityManager, tenantId: string): Promise<boolean> {
  const [r] = await em.query(
    `SELECT data->>'estoque_negativo' v FROM erp_records WHERE tenant_id=$1 AND resource='config-erp' AND deleted_at IS NULL LIMIT 1`, [tenantId]);
  return r?.v === 'true';
}
