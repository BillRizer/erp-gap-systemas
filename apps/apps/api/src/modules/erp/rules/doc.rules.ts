import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Rec, ResourceRules, RuleCtx } from './rule.types';
import { getConfig, r2, r3, today } from '../lib/finance';
import { lancarMovimento } from './estoque.rules';
import { estornarLancamentos, gerarParcelas } from './financeiro.rules';

type Item = { produto_id: string; quantidade: number; preco_unitario?: number; desconto_pct?: number; total?: number };

async function precoDe(ctx: RuleCtx, produto: Rec, tabela: Rec | undefined, data: string): Promise<number> {
  let preco = Number(produto.data.preco_venda ?? 0);
  const promos = await ctx.erp.all(ctx.em, ctx.tenantId, 'promocoes', `AND data->>'ativo' IS DISTINCT FROM 'false' AND data->>'inicio' <= '${data}' AND data->>'fim' >= '${data}'`);
  for (const pr of promos) {
    if ((pr.data.produtos ?? []).some((x: any) => x.produto_id === produto.id)) {
      const v = Number(pr.data.valor);
      preco = pr.data.tipo === 'preco_fixo' ? Math.min(preco, v) : Math.min(preco, preco * (1 - v / 100));
    }
  }
  if (tabela) {
    const e = (tabela.data.precos ?? []).find((x: any) => x.produto_id === produto.id);
    if (e) preco = Number(e.preco);
    else if (tabela.data.tipo_ajuste === 'desconto') preco = preco * (1 - Number(tabela.data.percentual ?? 0) / 100);
    else if (tabela.data.tipo_ajuste === 'acrescimo') preco = preco * (1 + Number(tabela.data.percentual ?? 0) / 100);
  }
  return r2(preco);
}

/** Recalcula itens e totais no servidor: o cliente nunca dita totais. */
export async function calcularDocumento(ctx: RuleCtx, d: Record<string, any>, itensKey = 'itens') {
  const itens: Item[] = d[itensKey] ?? [];
  if (!itens.length) throw new BadRequestException('Inclua ao menos um item');
  const prods = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'produtos', [...new Set(itens.map((i) => i.produto_id))]);
  const byId = new Map(prods.map((p) => [p.id, p]));
  const [tabela] = d.tabela_preco_id ? await ctx.erp.findMany(ctx.em, ctx.tenantId, 'tabelas-precos', [d.tabela_preco_id]) : [];
  let subtotal = 0;
  for (const it of itens) {
    const p = byId.get(it.produto_id);
    if (!p) throw new BadRequestException('Produto inexistente no item');
    if (p.data.ativo === false) throw new BadRequestException(`Produto inativo: ${p.data.nome}`);
    it.quantidade = r3(Number(it.quantidade));
    it.desconto_pct = Number(it.desconto_pct ?? 0);
    it.preco_unitario = it.preco_unitario !== undefined && it.preco_unitario !== null ? r2(Number(it.preco_unitario)) : await precoDe(ctx, p, tabela, d.data ?? today());
    it.total = r2(it.quantidade * it.preco_unitario * (1 - it.desconto_pct / 100));
    subtotal += it.total;
  }
  d.subtotal = r2(subtotal);
  const desc = Number(d.desconto_pct ?? 0);
  d.total = r2(subtotal * (1 - desc / 100) + Number(d.frete ?? 0) + Number(d.outras_despesas ?? 0));
  if (d.total < 0) throw new BadRequestException('Total negativo');
  return d;
}

/** Expande kits e filtra produtos que controlam estoque: devolve [produto_id, qtd]. */
export async function itensDeEstoque(ctx: RuleCtx, itens: Item[], depth = 0): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (depth > 3) throw new BadRequestException('Kits aninhados demais');
  const prods = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'produtos', [...new Set(itens.map((i) => i.produto_id))]);
  const byId = new Map(prods.map((p) => [p.id, p]));
  for (const it of itens) {
    const p = byId.get(it.produto_id)!;
    if (p.data.tipo === 'kit') {
      const sub = await itensDeEstoque(ctx, (p.data.kit_itens ?? []).map((k: any) => ({ produto_id: k.produto_id, quantidade: k.quantidade * it.quantidade })), depth + 1);
      for (const [id, q] of sub) out.set(id, (out.get(id) ?? 0) + q);
    } else if (p.data.controla_estoque !== false && p.data.tipo !== 'servico') {
      out.set(p.id, (out.get(p.id) ?? 0) + it.quantidade);
    }
  }
  return out;
}

export async function depositoPadrao(ctx: RuleCtx, preferido?: string): Promise<string | undefined> {
  if (preferido) return preferido;
  const cfg = await getConfig(ctx.em, ctx.tenantId);
  if (cfg.deposito_padrao_id) return cfg.deposito_padrao_id;
  const deps = await ctx.erp.all(ctx.em, ctx.tenantId, 'depositos', `AND data->>'ativo' IS DISTINCT FROM 'false'`);
  return (deps.find((x) => x.data.padrao) ?? deps[0])?.id;
}

/** Baixa estoque e gera os recebimentos de um documento. Usado por pedido, OS e agrupamento. */
export async function efetivarFaturamento(
  ctx: RuleCtx,
  rec: Rec,
  o: { resource: string; origem: 'venda' | 'os'; prefixo: string; baixaEstoque: boolean },
) {
  const d = rec.data;
  if (!d.cliente_id) throw new BadRequestException('Informe o cliente');
  if (!d.forma_pagamento_id) throw new BadRequestException('Informe a forma de pagamento para faturar');
  const movimentos: string[] = [];
  if (o.baixaEstoque && !d.estoque_baixado) {
    const necessidade = await itensDeEstoque(ctx, d.itens);
    if (necessidade.size) {
      const dep = await depositoPadrao(ctx, d.deposito_id);
      if (!dep) throw new BadRequestException('Informe o depósito de saída (nenhum depósito padrão configurado)');
      for (const [produto_id, quantidade] of necessidade) {
        const m = await lancarMovimento(ctx, { tipo: 'saida', produto_id, deposito_id: dep, quantidade, data: today(), origem: o.origem, documento: `${o.prefixo}-${rec.code}` });
        movimentos.push(m.id);
      }
    }
  }
  let total = Number(d.total);
  let valeAbatido = 0;
  if (d.vale_id) {
    const [v] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'vales', [d.vale_id]);
    if (!v || v.data.cliente_id !== d.cliente_id) throw new BadRequestException('Vale de crédito inválido para este cliente');
    if (v.data.validade && v.data.validade < today()) throw new BadRequestException('Vale de crédito vencido');
    valeAbatido = Math.min(Number(v.data.saldo), total);
    await ctx.erp.patchData(ctx, 'vales', v.id, { saldo: r2(Number(v.data.saldo) - valeAbatido) });
    total = r2(total - valeAbatido);
  }
  const parcelas = await gerarParcelas(ctx, { tipo: 'receita', total, formaId: d.forma_pagamento_id, baseDate: today(), descricao: `${o.prefixo} ${rec.code}`, origem: o.origem, origem_id: rec.id, pessoa_id: d.cliente_id, documento: `${o.prefixo}-${rec.code}` });
  return { movimentos, lancamentos: parcelas.map((p) => p.id), valeAbatido };
}

export async function estornarFaturamento(ctx: RuleCtx, rec: Rec) {
  await estornarLancamentos(ctx, rec.data.lancamento_ids ?? []);
  for (const id of rec.data.movimento_ids ?? []) await ctx.em.query(`UPDATE erp_records SET deleted_at=now() WHERE id=$1`, [id]);
  if (rec.data.vale_id && rec.data.vale_abatido) {
    const [v] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'vales', [rec.data.vale_id]);
    if (v) await ctx.erp.patchData(ctx, 'vales', v.id, { saldo: r2(Number(v.data.saldo) + Number(rec.data.vale_abatido)) });
  }
}

const bloqueado = (st: string) => ['faturado', 'cancelado', 'faturada', 'cancelada'].includes(st);

export const vendasRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    await calcularDocumento(ctx, d);
    d.status = existing?.data.status ?? (d.tipo_doc === 'orcamento' ? 'orcamento' : 'aberto');
    d.origem = existing?.data.origem ?? 'venda_direta';
    return d;
  },
  lockedReason: (r) => (bloqueado(r.data.status) ? `Documento ${r.data.status}: não pode ser alterado.` : null),
  async beforeDelete(_c, rec) {
    if (rec.data.status === 'faturado') throw new ConflictException('Pedido faturado: cancele antes de excluir.');
  },
  actions: {
    async aprovar(ctx, rec) {
      if (rec.data.status !== 'orcamento') throw new ConflictException('Só orçamentos podem ser aprovados');
      await ctx.erp.patchData(ctx, 'vendas', rec.id, { status: 'aberto', tipo_doc: 'pedido' });
    },
    async faturar(ctx, rec) {
      if (rec.data.status !== 'aberto') throw new ConflictException('Só pedidos abertos podem ser faturados');
      const r = await efetivarFaturamento(ctx, rec, { resource: 'vendas', origem: 'venda', prefixo: 'PED', baixaEstoque: true });
      await ctx.erp.patchData(ctx, 'vendas', rec.id, { status: 'faturado', data_faturamento: today(), movimento_ids: r.movimentos, lancamento_ids: r.lancamentos, vale_abatido: r.valeAbatido || undefined });
      return { ok: true, lancamentos: r.lancamentos.length };
    },
    async cancelar(ctx, rec) {
      if (rec.data.status === 'cancelado') throw new ConflictException('Já cancelado');
      if (rec.data.status === 'faturado') await estornarFaturamento(ctx, rec);
      await ctx.erp.patchData(ctx, 'vendas', rec.id, { status: 'cancelado' });
    },
    async gerar_nfe(ctx, rec) { const { gerarNfeDoPedido } = await import('../fiscal/nfe.service'); return gerarNfeDoPedido(ctx, rec); },
    async duplicar(ctx, rec) {
      const { itens, cliente_id, vendedor_id, empresa_id, forma_pagamento_id, tabela_preco_id, deposito_id, observacoes, desconto_pct, frete, outras_despesas } = rec.data;
      const novo = await ctx.erp.createIn(ctx, 'vendas', { tipo_doc: 'orcamento', data: today(), itens: itens.map((i: Item) => ({ produto_id: i.produto_id, quantidade: i.quantidade, desconto_pct: i.desconto_pct })), cliente_id, vendedor_id, empresa_id, forma_pagamento_id, tabela_preco_id, deposito_id, observacoes, desconto_pct, frete, outras_despesas });
      return { id: novo.id, code: novo.code };
    },
  },
};

export const osRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    if (d.itens?.length) await calcularDocumento(ctx, d); else { d.itens = []; d.subtotal = 0; d.total = r2(Number(d.frete ?? 0) + Number(d.outras_despesas ?? 0)); }
    d.status = existing?.data.status ?? 'aberta';
    return d;
  },
  lockedReason: (r) => (['faturada', 'cancelada'].includes(r.data.status) ? `OS ${r.data.status}: não pode ser alterada.` : null),
  actions: {
    async iniciar(ctx, rec) { if (rec.data.status !== 'aberta') throw new ConflictException('OS não está aberta'); await ctx.erp.patchData(ctx, 'ordens-servico', rec.id, { status: 'em_andamento' }); },
    async concluir(ctx, rec) {
      if (!['aberta', 'em_andamento'].includes(rec.data.status)) throw new ConflictException('OS não pode ser concluída neste status');
      await ctx.erp.patchData(ctx, 'ordens-servico', rec.id, { status: 'concluida', data_conclusao: today() });
    },
    async faturar(ctx, rec) {
      if (rec.data.status !== 'concluida') throw new ConflictException('Conclua a OS antes de faturar');
      if (!Number(rec.data.total)) throw new BadRequestException('OS sem valor para faturar');
      const r = await efetivarFaturamento(ctx, rec, { resource: 'ordens-servico', origem: 'os', prefixo: 'OS', baixaEstoque: true });
      await ctx.erp.patchData(ctx, 'ordens-servico', rec.id, { status: 'faturada', data_faturamento: today(), movimento_ids: r.movimentos, lancamento_ids: r.lancamentos });
    },
    async cancelar(ctx, rec) {
      if (rec.data.status === 'cancelada') throw new ConflictException('Já cancelada');
      if (rec.data.status === 'faturada') await estornarFaturamento(ctx, rec);
      await ctx.erp.patchData(ctx, 'ordens-servico', rec.id, { status: 'cancelada' });
    },
  },
};
