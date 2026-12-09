import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ResourceRules, RuleCtx } from './rule.types';
import { r2, r3, today } from '../lib/finance';
import { lancarMovimento } from './estoque.rules';
import { estornarLancamentos, gerarParcelas } from './financeiro.rules';

type Item = { produto_id: string; quantidade: number; preco_unitario: number; total?: number };

async function totalizar(ctx: RuleCtx, d: Record<string, any>) {
  const itens: Item[] = d.itens ?? [];
  if (!itens.length) throw new BadRequestException('Inclua ao menos um item');
  const prods = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'produtos', itens.map((i) => i.produto_id));
  if (new Set(itens.map((i) => i.produto_id)).size !== prods.length) throw new BadRequestException('Produto inexistente no item');
  let sub = 0;
  for (const it of itens) { it.quantidade = r3(it.quantidade); it.total = r2(it.quantidade * it.preco_unitario); sub += it.total; }
  d.total = r2(sub * (1 - Number(d.desconto_pct ?? 0) / 100) + Number(d.frete ?? 0) + Number(d.outras_despesas ?? 0));
  return d;
}

export const cotacoesRules: ResourceRules = {
  async beforeSave(ctx, d, existing) { d.status = existing?.data.status ?? 'aberta'; return totalizar(ctx, d); },
  lockedReason: (r) => (r.data.status !== 'aberta' ? 'Cotação já decidida.' : null),
  actions: {
    async aprovar(ctx, rec) {
      if (rec.data.status !== 'aberta') throw new ConflictException('Cotação já decidida');
      if (rec.data.validade && rec.data.validade < today()) throw new ConflictException('Cotação vencida');
      const oc = await ctx.erp.createIn(ctx, 'ordens-compra', { fornecedor_id: rec.data.fornecedor_id, data: today(), itens: rec.data.itens, observacoes: `Gerada da cotação ${rec.code}` });
      await ctx.erp.patchData(ctx, 'ordens-compra', oc.id, { cotacao_id: rec.id });
      await ctx.erp.patchData(ctx, 'cotacoes', rec.id, { status: 'aprovada' });
      return { id: oc.id, code: oc.code };
    },
    async rejeitar(ctx, rec) { await ctx.erp.patchData(ctx, 'cotacoes', rec.id, { status: 'rejeitada' }); },
  },
};

export const ordensCompraRules: ResourceRules = {
  async beforeSave(ctx, d, existing) { d.status = existing?.data.status ?? 'aprovada'; return totalizar(ctx, d); },
  lockedReason: (r) => (r.data.status !== 'aprovada' ? `Ordem ${r.data.status}.` : null),
  actions: {
    async gerar_nota(ctx, rec, p) {
      if (rec.data.status !== 'aprovada') throw new ConflictException('Ordem não está aprovada');
      const nota = await ctx.erp.createIn(ctx, 'notas-entrada', {
        fornecedor_id: rec.data.fornecedor_id, numero: String(p.numero ?? `OC-${rec.code}`), data_emissao: p.data_emissao ?? today(), data_entrada: today(),
        deposito_id: p.deposito_id, forma_pagamento_id: p.forma_pagamento_id, itens: rec.data.itens, observacoes: `Recebimento da ordem de compra ${rec.code}`,
      });
      await ctx.erp.patchData(ctx, 'ordens-compra', rec.id, { status: 'recebida', nota_id: nota.id });
      return { id: nota.id, code: nota.code };
    },
    async cancelar(ctx, rec) { await ctx.erp.patchData(ctx, 'ordens-compra', rec.id, { status: 'cancelada' }); },
  },
};

export const notasEntradaRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    d.status = existing?.data.status ?? 'rascunho';
    if (d.chave_acesso && !/^\d{44}$/.test(d.chave_acesso)) throw new BadRequestException('Chave de acesso deve ter 44 dígitos');
    return totalizar(ctx, d);
  },
  lockedReason: (r) => (r.data.status !== 'rascunho' ? `Nota ${r.data.status}: não pode ser alterada.` : null),
  actions: {
    async lancar(ctx, rec) {
      const d = rec.data;
      if (d.status !== 'rascunho') throw new ConflictException('Nota já lançada');
      const prods = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'produtos', d.itens.map((i: Item) => i.produto_id));
      const byId = new Map(prods.map((p) => [p.id, p]));
      const movs: string[] = [];
      // custo efetivo = preço + rateio proporcional de frete/outras despesas e desconto
      const sub = d.itens.reduce((a: number, i: Item) => a + Number(i.total), 0);
      const fator = sub > 0 ? Number(d.total) / sub : 1;
      for (const it of d.itens as Item[]) {
        const p = byId.get(it.produto_id)!;
        if (p.data.controla_estoque === false || p.data.tipo === 'servico') continue;
        const custo = r2(it.preco_unitario * fator);
        const m = await lancarMovimento(ctx, { tipo: 'entrada', produto_id: p.id, deposito_id: d.deposito_id, quantidade: it.quantidade, data: d.data_entrada, origem: 'compra', documento: `NF ${d.numero}`, custo_unitario: custo });
        movs.push(m.id);
        await ctx.erp.patchData(ctx, 'produtos', p.id, { preco_custo: custo });
      }
      const parcelas = await gerarParcelas(ctx, { tipo: 'despesa', total: Number(d.total), formaId: d.forma_pagamento_id, baseDate: d.data_entrada, descricao: `NF ${d.numero}`, origem: 'compra', origem_id: rec.id, pessoa_id: d.fornecedor_id, documento: `NF ${d.numero}`, plano_conta_id: d.plano_conta_id });
      await ctx.erp.patchData(ctx, 'notas-entrada', rec.id, { status: 'lancada', movimento_ids: movs, lancamento_ids: parcelas.map((p) => p.id) });
    },
    async cancelar(ctx, rec) {
      if (rec.data.status === 'cancelada') throw new ConflictException('Já cancelada');
      if (rec.data.status === 'lancada') {
        await estornarLancamentos(ctx, rec.data.lancamento_ids ?? []);
        for (const id of rec.data.movimento_ids ?? []) await ctx.em.query(`UPDATE erp_records SET deleted_at=now() WHERE id=$1`, [id]);
      }
      await ctx.erp.patchData(ctx, 'notas-entrada', rec.id, { status: 'cancelada' });
    },
  },
};
