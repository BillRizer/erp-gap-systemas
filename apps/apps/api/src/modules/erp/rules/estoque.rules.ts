import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ResourceRules, RuleCtx } from './rule.types';
import { permiteNegativo, reservado, saldo } from '../lib/stock';

/** Cria movimentação gerada pelo sistema (venda, compra, transferência...). */
export async function lancarMovimento(
  ctx: RuleCtx,
  m: { tipo: 'entrada' | 'saida'; produto_id: string; deposito_id: string; quantidade: number; data: string; origem: string; documento?: string; custo_unitario?: number },
) {
  return ctx.erp.createIn(ctx, 'movimentacoes', { ...m, qtd_assinada: 0 }, { skipValidate: true });
}

export const movimentacoesRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    d.qtd_assinada = d.tipo === 'entrada' ? d.quantidade : -d.quantidade;
    d.origem = existing?.data.origem ?? d.origem ?? 'manual';
    const [p] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'produtos', [d.produto_id]);
    if (p && p.data.controla_estoque === false) throw new BadRequestException('Este produto não controla estoque');
    if (d.tipo === 'saida' && !(await permiteNegativo(ctx.em, ctx.tenantId))) {
      let s = await saldo(ctx.em, ctx.tenantId, d.produto_id, d.deposito_id);
      if (existing && existing.data.produto_id === d.produto_id && existing.data.deposito_id === d.deposito_id) s -= Number(existing.data.qtd_assinada); // desfaz o efeito anterior
      if (s < d.quantidade) throw new BadRequestException(`Saldo insuficiente (disponível: ${s})`);
    }
    return d;
  },
  lockedReason: (r) => (r.data.origem && r.data.origem !== 'manual' ? `Movimentação gerada por ${r.data.origem}; altere o documento de origem.` : null),
  async afterSave(ctx, rec, existing) {
    // edição pode deixar o saldo negativo de quem tinha entrada: revalida
    if (existing && !(await permiteNegativo(ctx.em, ctx.tenantId))) {
      for (const dep of new Set([existing.data.deposito_id, rec.data.deposito_id])) {
        if ((await saldo(ctx.em, ctx.tenantId, existing.data.produto_id, dep)) < 0) throw new ConflictException('A alteração deixaria o saldo negativo');
      }
    }
  },
  async beforeDelete(ctx, rec) {
    if (rec.data.tipo === 'entrada' && !(await permiteNegativo(ctx.em, ctx.tenantId))) {
      const s = await saldo(ctx.em, ctx.tenantId, rec.data.produto_id, rec.data.deposito_id);
      if (s - Number(rec.data.qtd_assinada) < 0) throw new ConflictException('Excluir esta entrada deixaria o saldo negativo');
    }
  },
};

export const entreDepositosRules: ResourceRules = {
  beforeSave(_c, d, existing) {
    if (existing) throw new ConflictException('Transferência não pode ser alterada; exclua e lance novamente.');
    if (d.origem_id === d.destino_id) throw new BadRequestException('Origem e destino devem ser diferentes');
    return d;
  },
  async afterSave(ctx, rec, existing) {
    if (existing) return;
    const base = { produto_id: rec.data.produto_id, quantidade: rec.data.quantidade, data: rec.data.data, origem: 'transferencia', documento: `TRF-${rec.code}` };
    const s = await lancarMovimento(ctx, { ...base, tipo: 'saida', deposito_id: rec.data.origem_id });
    const e = await lancarMovimento(ctx, { ...base, tipo: 'entrada', deposito_id: rec.data.destino_id });
    await ctx.erp.patchData(ctx, 'entre-depositos', rec.id, { mov_ids: [s.id, e.id] });
  },
  lockedReason: () => null,
  async beforeDelete(ctx, rec) {
    // estorna: remove as duas movimentações (já validadas para não ficar negativo)
    for (const id of rec.data.mov_ids ?? []) {
      const [m] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'movimentacoes', [id]);
      if (!m) continue;
      if (m.data.tipo === 'entrada' && !(await permiteNegativo(ctx.em, ctx.tenantId))) {
        if ((await saldo(ctx.em, ctx.tenantId, m.data.produto_id, m.data.deposito_id)) - Number(m.data.qtd_assinada) < 0) throw new ConflictException('Estornar deixaria o saldo do destino negativo');
      }
      await ctx.em.query(`UPDATE erp_records SET deleted_at=now() WHERE id=$1`, [id]);
    }
  },
};

export const reservasRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    if (d.status === 'ativa') {
      const disp = (await saldo(ctx.em, ctx.tenantId, d.produto_id, d.deposito_id)) - (await reservado(ctx.em, ctx.tenantId, d.produto_id, d.deposito_id)) + (existing?.data.status === 'ativa' ? Number(existing.data.quantidade) : 0);
      if (d.quantidade > disp && !(await permiteNegativo(ctx.em, ctx.tenantId))) throw new BadRequestException(`Estoque disponível insuficiente para reservar (disponível: ${disp})`);
    }
    return d;
  },
  actions: {
    async cancelar(ctx, rec) {
      if (rec.data.status !== 'ativa') throw new ConflictException('Só reservas ativas podem ser canceladas');
      await ctx.erp.patchData(ctx, 'reservas', rec.id, { status: 'cancelada' });
    },
  },
};
