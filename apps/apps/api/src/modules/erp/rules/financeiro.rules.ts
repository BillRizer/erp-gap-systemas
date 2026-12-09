import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ResourceRules, Rec, RuleCtx } from './rule.types';
import { addDays, getConfig, r2, splitInstallments, today } from '../lib/finance';

export interface NovoLancamento {
  tipo: 'receita' | 'despesa';
  descricao: string;
  valor: number;
  vencimento: string;
  pessoa_id?: string | null;
  origem: string;
  origem_id?: string;
  documento?: string;
  plano_conta_id?: string | null;
  forma_pagamento_id?: string | null;
  conta_id?: string | null;
  parcela_num?: number;
  parcela_total?: number;
  quitado?: boolean;
}

export async function criarLancamento(ctx: RuleCtx, n: NovoLancamento): Promise<Rec> {
  const cfg = await getConfig(ctx.em, ctx.tenantId);
  const plano = n.plano_conta_id ?? (n.tipo === 'receita' ? cfg.plano_conta_receita_id : cfg.plano_conta_despesa_id);
  const data: Record<string, any> = {
    tipo: n.tipo, descricao: n.descricao, valor: r2(n.valor), data_lancamento: today(), vencimento: n.vencimento,
    pessoa_id: n.pessoa_id ?? undefined, documento: n.documento, plano_conta_id: plano ?? undefined,
    forma_pagamento_id: n.forma_pagamento_id ?? undefined, conta_id: n.conta_id ?? undefined,
    parcela_num: n.parcela_num, parcela_total: n.parcela_total,
    situacao: n.quitado ? 'pago' : 'pendente', origem: n.origem, origem_id: n.origem_id, conciliado: false,
  };
  if (n.quitado) { data.data_quitacao = today(); data.valor_pago = r2(n.valor); }
  for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];
  return ctx.erp.createIn(ctx, 'lancamentos', data, { skipValidate: true });
}

/** Gera as parcelas de uma forma de pagamento. */
export async function gerarParcelas(
  ctx: RuleCtx,
  o: { tipo: 'receita' | 'despesa'; total: number; formaId?: string | null; baseDate: string; descricao: string; origem: string; origem_id: string; pessoa_id?: string | null; documento?: string; plano_conta_id?: string | null },
): Promise<Rec[]> {
  if (o.total <= 0) return [];
  let n = 1, intervalo = 30, prazo = 0, auto = false, conta: string | null = null;
  if (o.formaId) {
    const [f] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'formas-pagamento', [o.formaId]);
    if (f) { n = f.data.parcelas ?? 1; intervalo = f.data.intervalo_dias ?? 30; prazo = f.data.prazo_primeira ?? 0; auto = !!f.data.baixa_automatica; conta = f.data.conta_id ?? null; }
  }
  const out: Rec[] = [];
  const parts = splitInstallments(o.total, n);
  for (let i = 0; i < n; i++) {
    out.push(await criarLancamento(ctx, {
      tipo: o.tipo, valor: parts[i], vencimento: addDays(o.baseDate, prazo + i * intervalo), descricao: n > 1 ? `${o.descricao} (${i + 1}/${n})` : o.descricao,
      pessoa_id: o.pessoa_id, origem: o.origem, origem_id: o.origem_id, documento: o.documento, plano_conta_id: o.plano_conta_id,
      forma_pagamento_id: o.formaId, conta_id: conta, parcela_num: n > 1 ? i + 1 : undefined, parcela_total: n > 1 ? n : undefined, quitado: auto,
    }));
  }
  return out;
}

/** Remove (estorna) lançamentos gerados por um documento; recusa se algum já foi quitado manualmente. */
export async function estornarLancamentos(ctx: RuleCtx, ids: string[], opts: { force?: boolean } = {}) {
  const recs = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'lancamentos', ids);
  const pagos = recs.filter((r) => r.data.situacao === 'pago' && !opts.force);
  if (pagos.length) throw new ConflictException('Existem lançamentos já quitados; estorne as quitações antes de cancelar.');
  for (const r of recs) await ctx.em.query(`UPDATE erp_records SET deleted_at=now() WHERE id=$1`, [r.id]);
}

export const lancamentosRules: ResourceRules = {
  beforeSave(_c, d, existing) {
    d.origem = existing?.data.origem ?? d.origem ?? 'manual';
    d.situacao = existing?.data.situacao ?? d.situacao ?? 'pendente';
    if (d.vencimento < d.data_lancamento && !existing) { /* vencimento retroativo é permitido (lançamento de conta vencida) */ }
    return d;
  },
  lockedReason: (r) => (r.data.situacao === 'pago' ? 'Lançamento quitado: estorne a quitação para editar.' : r.data.situacao === 'cancelado' ? 'Lançamento cancelado.' : null),
  async beforeDelete(_c, rec) {
    if (rec.data.origem && rec.data.origem !== 'manual') throw new ConflictException(`Lançamento gerado por ${rec.data.origem}: cancele o documento de origem.`);
  },
  actions: {
    async quitar(ctx, rec, p) {
      if (rec.data.situacao !== 'pendente') throw new ConflictException('Só lançamentos pendentes podem ser quitados');
      const conta = p.conta_id ?? rec.data.conta_id;
      if (!conta) throw new BadRequestException('Informe a conta bancária da quitação');
      const [c] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'contas-bancarias', [conta]);
      if (!c) throw new BadRequestException('Conta bancária inválida');
      const data = p.data ?? today();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new BadRequestException('Data inválida');
      const valor = Number(rec.data.valor);
      const pago = r2(Number(p.valor_pago ?? valor));
      if (!(pago > 0)) throw new BadRequestException('Valor pago inválido');
      await ctx.erp.patchData(ctx, 'lancamentos', rec.id, { situacao: 'pago', data_quitacao: data, valor_pago: pago, conta_id: conta });
      if (pago < valor) {
        const resto = r2(valor - pago);
        await criarLancamento(ctx, {
          tipo: rec.data.tipo, descricao: `${rec.data.descricao} (saldo)`, valor: resto, vencimento: rec.data.vencimento, pessoa_id: rec.data.pessoa_id,
          origem: rec.data.origem, origem_id: rec.data.origem_id, plano_conta_id: rec.data.plano_conta_id, conta_id: conta, documento: rec.data.documento,
        });
        return { ok: true, saldo_restante: resto };
      }
      return { ok: true };
    },
    async estornar(ctx, rec) {
      if (rec.data.situacao !== 'pago') throw new ConflictException('Lançamento não está quitado');
      if (rec.data.conciliado) throw new ConflictException('Lançamento conciliado com o extrato: desfaça a conciliação primeiro');
      await ctx.em.query(`UPDATE erp_records SET data = (data - 'data_quitacao' - 'valor_pago') || '{"situacao":"pendente"}'::jsonb, updated_at=now() WHERE id=$1`, [rec.id]);
    },
    async cancelar(ctx, rec) {
      if (rec.data.situacao !== 'pendente') throw new ConflictException('Só lançamentos pendentes podem ser cancelados');
      await ctx.erp.patchData(ctx, 'lancamentos', rec.id, { situacao: 'cancelado' });
    },
  },
};

export const transferenciasRules: ResourceRules = {
  beforeSave(_c, d) {
    if (d.conta_origem_id === d.conta_destino_id) throw new BadRequestException('Origem e destino devem ser diferentes');
    return d;
  },
};

export const chequesRules: ResourceRules = {
  beforeSave(_c, d, existing) { d.status = existing?.data.status ?? d.status ?? 'carteira'; return d; },
  lockedReason: (r) => (r.data.status !== 'carteira' ? 'Cheque já movimentado.' : null),
  actions: {
    async compensar(ctx, rec) {
      if (!rec.data.conta_id) throw new BadRequestException('Informe a conta de depósito/pagamento no cheque antes de compensar');
      if (rec.data.status !== 'carteira') throw new ConflictException('Cheque não está em carteira');
      await ctx.erp.patchData(ctx, 'cheques', rec.id, { status: 'compensado', data_compensacao: today() });
    },
    async devolver(ctx, rec) { await ctx.erp.patchData(ctx, 'cheques', rec.id, { status: 'devolvido' }); },
    async cancelar(ctx, rec) { await ctx.erp.patchData(ctx, 'cheques', rec.id, { status: 'cancelado' }); },
  },
};

export const boletosRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    if (existing) throw new ConflictException('Boleto não pode ser alterado');
    const [l] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'lancamentos', [d.lancamento_id]);
    if (!l || l.data.tipo !== 'receita' || l.data.situacao !== 'pendente') throw new BadRequestException('Selecione um lançamento de receita pendente');
    d.valor = l.data.valor; d.status = 'gerado'; d.nosso_numero = `${Date.now()}`.slice(-10);
    return d;
  },
  lockedReason: () => null,
  actions: { async cancelar(ctx, rec) { await ctx.erp.patchData(ctx, 'boletos', rec.id, { status: 'cancelado' }); } },
};

export const extratoRules: ResourceRules = {
  actions: {
    async ignorar(ctx, rec) { await ctx.erp.patchData(ctx, 'extrato-itens', rec.id, { status: 'ignorado' }); },
    async gerar_lancamento(ctx, rec) {
      const v = Number(rec.data.valor);
      const l = await criarLancamento(ctx, { tipo: v >= 0 ? 'receita' : 'despesa', descricao: rec.data.descricao ?? 'Extrato', valor: Math.abs(v), vencimento: rec.data.data, origem: 'manual', conta_id: rec.data.conta_id, quitado: true });
      await ctx.em.query(`UPDATE erp_records SET data = data || jsonb_build_object('conciliado', true) WHERE id=$1`, [l.id]);
      await ctx.erp.patchData(ctx, 'extrato-itens', rec.id, { status: 'conciliado', lancamento_id: l.id });
    },
  },
};
