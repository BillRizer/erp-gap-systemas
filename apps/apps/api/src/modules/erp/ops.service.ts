import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { addDays, today } from './lib/finance';

@Injectable()
export class OpsService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  private n = (v: unknown) => Number(v ?? 0);

  private cache = new Map<string, { at: number; v: unknown }>();
  private async cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.v as T;
    const v = await fn();
    this.cache.set(key, { at: Date.now(), v });
    if (this.cache.size > 500) this.cache.delete(this.cache.keys().next().value as string);
    return v;
  }

  /** Dashboard: consultas independentes em paralelo; resultado em cache por 30s (por empresa). */
  dashboard(tenantId: string) {
    return this.cached(`dash:${tenantId}:${today()}`, 30_000, () => this.buildDashboard(tenantId));
  }

  private async buildDashboard(tenantId: string) {
    const t = today();
    const mes = t.slice(0, 7);
    const fim = addDays(`${mes}-28`, 10).slice(0, 7) + '-01'; // 1º dia do mês seguinte
    const q = async (sql: string, args: unknown[] = []) => (await this.ds.query(sql, [tenantId, ...args]))[0] as Record<string, any>;
    const money = (tipo: string) => `SELECT COALESCE(SUM((data->>'valor')::numeric) FILTER (WHERE data->>'vencimento' < $2),0)::float8 vencido, COALESCE(SUM((data->>'valor')::numeric) FILTER (WHERE data->>'vencimento' >= $2 AND data->>'vencimento' <= $3),0)::float8 proximos FROM erp_records WHERE tenant_id=$1 AND resource='lancamentos' AND deleted_at IS NULL AND data->>'tipo'='${tipo}' AND data->>'situacao'='pendente'`;
    const [vendasMes, abertos, receber, pagar, baixo, contas, saldoLanc, serie] = await Promise.all([
      q(`SELECT COALESCE(SUM((data->>'total')::numeric),0)::float8 total, count(*)::int qtd FROM erp_records WHERE tenant_id=$1 AND resource='vendas' AND deleted_at IS NULL AND data->>'status'='faturado' AND data->>'data_faturamento' >= $2 AND data->>'data_faturamento' < $3`, [`${mes}-01`, fim]),
      q(`SELECT count(*)::int qtd, COALESCE(SUM((data->>'total')::numeric),0)::float8 total FROM erp_records WHERE tenant_id=$1 AND resource='vendas' AND deleted_at IS NULL AND data->>'status'='aberto'`),
      q(money('receita'), [t, addDays(t, 7)]),
      q(money('despesa'), [t, addDays(t, 7)]),
      // produtos com mínimo definido cujo saldo total (todas as depósitos) está abaixo dele
      q(`SELECT count(*)::int qtd FROM erp_records p LEFT JOIN (SELECT produto_id, SUM(qtd) q FROM erp_estoque WHERE tenant_id=$1 GROUP BY 1) e ON e.produto_id = p.id
         WHERE p.tenant_id=$1 AND p.resource='produtos' AND p.deleted_at IS NULL AND p.data->>'controla_estoque' IS DISTINCT FROM 'false' AND p.data->>'tipo' <> 'servico' AND COALESCE((p.data->>'estoque_minimo')::numeric,0) > 0
           AND COALESCE(e.q,0) < (p.data->>'estoque_minimo')::numeric`),
      q(`SELECT COALESCE(SUM((data->>'saldo_inicial')::numeric),0)::float8 v FROM erp_records WHERE tenant_id=$1 AND resource='contas-bancarias' AND deleted_at IS NULL`),
      q(`SELECT COALESCE(SUM(mov),0)::float8 v FROM erp_saldo WHERE tenant_id=$1`),
      this.ds.query(`SELECT data->>'data_faturamento' dia, SUM((data->>'total')::numeric)::float8 total FROM erp_records WHERE tenant_id=$1 AND resource='vendas' AND deleted_at IS NULL AND data->>'status'='faturado' AND data->>'data_faturamento' >= $2 GROUP BY 1 ORDER BY 1`, [tenantId, addDays(t, -29)]) as Promise<{ dia: string; total: number }[]>,
    ]);
    const por = new Map(serie.map((x) => [x.dia, Number(x.total)]));
    const dias = Array.from({ length: 30 }, (_, i) => addDays(t, i - 29)).map((dia) => ({ dia, total: por.get(dia) ?? 0 }));
    return { vendasMes, pedidosAbertos: abertos, receber, pagar, estoqueBaixo: baixo.qtd, saldoContas: Math.round((this.n(contas.v) + this.n(saldoLanc.v)) * 100) / 100, vendasUltimos30Dias: dias };
  }

  painelVendas(tenantId: string, from: string, to: string) {
    return this.cached(`painel:${tenantId}:${from}:${to}`, 60_000, () => this.buildPainel(tenantId, from, to));
  }

  private async buildPainel(tenantId: string, from: string, to: string) {
    const mk = (a: string) => `${a}.tenant_id=$1 AND ${a}.resource='vendas' AND ${a}.deleted_at IS NULL AND ${a}.data->>'status'='faturado' AND ${a}.data->>'data_faturamento' BETWEEN $2 AND $3`;
    const base = mk('erp_records');
    const totQ = this.ds.query(`SELECT COALESCE(SUM((data->>'total')::numeric),0)::float8 total, count(*)::int qtd FROM erp_records WHERE ${base}`, [tenantId, from, to]);
    const vendQ = this.ds.query(
      `SELECT COALESCE(p.data->>'nome','(sem vendedor)') vendedor, count(*)::int qtd, SUM((v.data->>'total')::numeric)::float8 total
       FROM erp_records v LEFT JOIN erp_records p ON p.id = (v.data->>'vendedor_id')::uuid WHERE ${mk('v')} GROUP BY 1 ORDER BY total DESC`, [tenantId, from, to]);
    const prodQ = this.ds.query(
      `SELECT COALESCE(p.data->>'nome','?') produto, SUM((i->>'quantidade')::numeric)::float8 quantidade, SUM((i->>'total')::numeric)::float8 total
       FROM erp_records v CROSS JOIN LATERAL jsonb_array_elements(v.data->'itens') i LEFT JOIN erp_records p ON p.id = (i->>'produto_id')::uuid
       WHERE ${mk('v')} GROUP BY 1 ORDER BY total DESC LIMIT 10`, [tenantId, from, to]);
    const serieQ = this.ds.query(`SELECT data->>'data_faturamento' dia, SUM((data->>'total')::numeric)::float8 total FROM erp_records WHERE ${base} GROUP BY 1 ORDER BY 1`, [tenantId, from, to]);
    const [[tot], vendedores, produtos, serie] = await Promise.all([totQ, vendQ, prodQ, serieQ]);
    return { total: tot.total, qtd: tot.qtd, ticketMedio: tot.qtd ? Math.round((tot.total / tot.qtd) * 100) / 100 : 0, vendedores, produtos, serie };
  }
}
