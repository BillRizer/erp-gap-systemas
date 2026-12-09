import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ResourceRules, RuleCtx } from './rule.types';
import { addDays, r2, r3, today } from '../lib/finance';
import { lancarMovimento } from './estoque.rules';
import { calcularDocumento, depositoPadrao, efetivarFaturamento, estornarFaturamento, itensDeEstoque } from './doc.rules';
import { criarLancamento, estornarLancamentos } from './financeiro.rules';
import { saldo } from '../lib/stock';

export const valesRules: ResourceRules = {
  beforeSave(_c, d, existing) {
    d.origem = existing?.data.origem ?? d.origem ?? 'manual';
    d.saldo = existing ? Math.min(Number(existing.data.saldo), d.valor) : (d.saldo ?? d.valor);
    return d;
  },
};

export const devolucoesRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    if (existing) throw new ConflictException('Devolução não pode ser alterada');
    const [v] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'vendas', [d.venda_id]);
    if (!v || v.data.status !== 'faturado') throw new BadRequestException('Selecione um pedido faturado');
    // quantidade devolvível = vendida - já devolvida
    const prev = await ctx.erp.all(ctx.em, ctx.tenantId, 'devolucoes', `AND data->>'venda_id'='${v.id}'`);
    const devolvido = new Map<string, number>();
    for (const p of prev) for (const i of p.data.itens) devolvido.set(i.produto_id, (devolvido.get(i.produto_id) ?? 0) + Number(i.quantidade));
    let valor = 0;
    for (const it of d.itens) {
      const vi = v.data.itens.filter((x: any) => x.produto_id === it.produto_id);
      if (!vi.length) throw new BadRequestException('Produto não consta no pedido');
      const vendida = vi.reduce((a: number, x: any) => a + Number(x.quantidade), 0);
      if (it.quantidade + (devolvido.get(it.produto_id) ?? 0) > vendida) throw new BadRequestException('Quantidade devolvida excede a vendida');
      const unit = (vi[0].total / vi[0].quantidade) * (1 - Number(v.data.desconto_pct ?? 0) / 100);
      valor += unit * it.quantidade;
    }
    d.valor = r2(valor); d.cliente_id = v.data.cliente_id;
    return d;
  },
  lockedReason: () => null,
  async afterSave(ctx, rec, existing) {
    if (existing) return;
    const d = rec.data;
    const necess = await itensDeEstoque(ctx, d.itens);
    for (const [produto_id, quantidade] of necess) await lancarMovimento(ctx, { tipo: 'entrada', produto_id, deposito_id: d.deposito_id, quantidade, data: d.data, origem: 'devolucao', documento: `DEV-${rec.code}` });
    if (d.destino === 'vale') {
      const vale = await ctx.erp.createIn(ctx, 'vales', { cliente_id: d.cliente_id, valor: d.valor, saldo: d.valor, origem: 'devolucao', observacoes: `Devolução ${rec.code}` }, { skipValidate: true });
      await ctx.erp.patchData(ctx, 'devolucoes', rec.id, { vale_id: vale.id });
    } else {
      const l = await criarLancamento(ctx, { tipo: 'despesa', descricao: `Devolução ${rec.code}`, valor: d.valor, vencimento: today(), pessoa_id: d.cliente_id, origem: 'devolucao', origem_id: rec.id });
      await ctx.erp.patchData(ctx, 'devolucoes', rec.id, { lancamento_id: l.id });
    }
  },
  async beforeDelete(ctx, rec) {
    if (rec.data.vale_id) {
      const [v] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'vales', [rec.data.vale_id]);
      if (v && Number(v.data.saldo) !== Number(v.data.valor)) throw new ConflictException('O vale gerado já foi utilizado');
      if (v) await ctx.em.query(`UPDATE erp_records SET deleted_at=now() WHERE id=$1`, [v.id]);
    }
    if (rec.data.lancamento_id) await estornarLancamentos(ctx, [rec.data.lancamento_id]);
    // estorna a entrada no estoque
    const movs = await ctx.erp.all(ctx.em, ctx.tenantId, 'movimentacoes', `AND data->>'documento'='DEV-${rec.code}'`);
    for (const m of movs) {
      if ((await saldo(ctx.em, ctx.tenantId, m.data.produto_id, m.data.deposito_id)) - Number(m.data.qtd_assinada) < 0) throw new ConflictException('Estornar a entrada deixaria o saldo negativo');
      await ctx.em.query(`UPDATE erp_records SET deleted_at=now() WHERE id=$1`, [m.id]);
    }
  },
};

export const agrupamentosRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    const ids = d.pedidos.map((p: any) => p.venda_id);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Pedido repetido no agrupamento');
    const vs = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'vendas', ids);
    for (const v of vs) {
      if (v.data.status !== 'aberto') throw new BadRequestException(`Pedido #${v.code} não está aberto`);
      if (v.data.cliente_id !== d.cliente_id) throw new BadRequestException(`Pedido #${v.code} é de outro cliente`);
    }
    d.total = r2(vs.reduce((a, v) => a + Number(v.data.total), 0));
    d.status = existing?.data.status ?? 'aberto';
    return d;
  },
  lockedReason: (r) => (r.data.status === 'faturado' ? 'Agrupamento faturado.' : null),
  actions: {
    async faturar(ctx, rec) {
      if (rec.data.status !== 'aberto') throw new ConflictException('Agrupamento já faturado');
      const ids = rec.data.pedidos.map((p: any) => p.venda_id);
      const vs = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'vendas', ids);
      const mov: Record<string, string[]> = {};
      for (const v of vs) {
        if (v.data.status !== 'aberto') throw new ConflictException(`Pedido #${v.code} não está mais aberto`);
        // baixa de estoque individual; o financeiro é um só (abaixo)
        const r = await efetivarFaturamento(ctx, { ...v, data: { ...v.data, forma_pagamento_id: rec.data.forma_pagamento_id, total: 0 } }, { resource: 'vendas', origem: 'venda', prefixo: 'PED', baixaEstoque: true });
        mov[v.id] = r.movimentos;
      }
      const { gerarParcelas } = await import('./financeiro.rules');
      const parcelas = await gerarParcelas(ctx, { tipo: 'receita', total: Number(rec.data.total), formaId: rec.data.forma_pagamento_id, baseDate: today(), descricao: `AGR ${rec.code}`, origem: 'venda', origem_id: rec.id, pessoa_id: rec.data.cliente_id, documento: `AGR-${rec.code}` });
      for (const v of vs) await ctx.erp.patchData(ctx, 'vendas', v.id, { status: 'faturado', data_faturamento: today(), movimento_ids: mov[v.id], lancamento_ids: [], agrupamento_id: rec.id });
      await ctx.erp.patchData(ctx, 'agrupamentos', rec.id, { status: 'faturado', lancamento_ids: parcelas.map((p) => p.id) });
    },
  },
};

export const consignadosRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    if (existing) throw new ConflictException('Consignação não pode ser alterada após o envio');
    d.status = 'aberto';
    return d;
  },
  lockedReason: () => null,
  async afterSave(ctx, rec, existing) {
    if (existing) return;
    const necess = await itensDeEstoque(ctx, rec.data.itens);
    for (const [produto_id, quantidade] of necess) await lancarMovimento(ctx, { tipo: 'saida', produto_id, deposito_id: rec.data.deposito_id, quantidade, data: rec.data.data_saida, origem: 'venda', documento: `CONS-${rec.code}` });
  },
  actions: {
    async acertar(ctx, rec, p) {
      if (rec.data.status !== 'aberto') throw new ConflictException('Consignação já acertada');
      const acertos: { produto_id: string; vendida: number; devolvida: number }[] = p.itens ?? [];
      const vendidos: any[] = [];
      for (const it of rec.data.itens) {
        const a = acertos.find((x) => x.produto_id === it.produto_id) ?? { vendida: 0, devolvida: 0 };
        if (r3(Number(a.vendida) + Number(a.devolvida)) !== r3(it.quantidade)) throw new BadRequestException('Vendida + devolvida deve ser igual à quantidade enviada');
        if (a.devolvida > 0) await lancarMovimento(ctx, { tipo: 'entrada', produto_id: it.produto_id, deposito_id: rec.data.deposito_id, quantidade: a.devolvida, data: today(), origem: 'devolucao', documento: `CONS-${rec.code}` });
        if (a.vendida > 0) vendidos.push({ produto_id: it.produto_id, quantidade: a.vendida, preco_unitario: it.preco_unitario });
      }
      let pedido: { id: string } | undefined;
      if (vendidos.length) {
        pedido = await ctx.erp.createIn(ctx, 'vendas', { tipo_doc: 'pedido', data: today(), cliente_id: rec.data.cliente_id, itens: vendidos, observacoes: `Consignação ${rec.code}`, deposito_id: rec.data.deposito_id, estoque_baixado: true }, { skipValidate: false });
        await ctx.erp.patchData(ctx, 'vendas', pedido.id, { estoque_baixado: true });
      }
      await ctx.erp.patchData(ctx, 'consignados', rec.id, { status: 'acertado', pedido_id: pedido?.id });
      return { pedido_id: pedido?.id };
    },
  },
};

export const promocoesRules: ResourceRules = {
  beforeSave(_c, d) {
    if (d.fim < d.inicio) throw new BadRequestException('Fim anterior ao início');
    if (d.tipo === 'percentual' && d.valor > 100) throw new BadRequestException('Percentual acima de 100');
    return d;
  },
};

export const caixasRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    if (!existing) {
      const abertos = await ctx.erp.all(ctx.em, ctx.tenantId, 'pdv-caixas', `AND data->>'status'='aberto' AND data->>'identificacao'='${String(d.identificacao).replace(/'/g, "''")}'`);
      if (abertos.length) throw new ConflictException('Já existe um caixa aberto com esta identificação');
    }
    d.status = existing?.data.status ?? 'aberto';
    d.total_vendas = existing?.data.total_vendas ?? 0;
    return d;
  },
  lockedReason: (r) => (r.data.status === 'fechado' ? 'Caixa fechado.' : null),
  actions: {
    async fechar(ctx, rec, p) {
      if (rec.data.status !== 'aberto') throw new ConflictException('Caixa já fechado');
      const contado = r2(Number(p.valor_fechamento ?? 0));
      const esperado = r2(Number(rec.data.valor_abertura) + Number(rec.data.total_vendas_dinheiro ?? 0));
      await ctx.erp.patchData(ctx, 'pdv-caixas', rec.id, { status: 'fechado', valor_fechamento: contado, diferenca: r2(contado - esperado) });
    },
  },
};

export const pdvVendasRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    if (existing) throw new ConflictException('Venda do PDV não pode ser alterada');
    const [cx] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'pdv-caixas', [d.caixa_id]);
    if (!cx || cx.data.status !== 'aberto') throw new BadRequestException('Caixa fechado ou inexistente');
    await calcularDocumento(ctx, d);
    const pago = r2(d.pagamentos.reduce((a: number, p: any) => a + Number(p.valor), 0));
    if (pago < d.total) throw new BadRequestException(`Pagamento insuficiente (falta ${r2(d.total - pago)})`);
    d.troco = r2(pago - d.total); d.status = 'concluida'; d.data = today();
    return d;
  },
  lockedReason: () => 'Venda do PDV não pode ser alterada.',
  async afterSave(ctx, rec, existing) {
    if (existing) return;
    const d = rec.data;
    const [cx] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'pdv-caixas', [d.caixa_id]);
    const necess = await itensDeEstoque(ctx, d.itens);
    const movs: string[] = [];
    for (const [produto_id, quantidade] of necess) movs.push((await lancarMovimento(ctx, { tipo: 'saida', produto_id, deposito_id: cx.data.deposito_id, quantidade, data: today(), origem: 'venda', documento: `PDV-${rec.code}` })).id);
    const lancs: string[] = [];
    let dinheiro = 0, restante = d.total;
    for (const p of d.pagamentos) {
      const [f] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'formas-pagamento', [p.forma_pagamento_id]);
      const valor = Math.min(Number(p.valor), restante); restante = r2(restante - valor);
      if (valor <= 0) continue;
      if (f?.data.meio === '01') dinheiro += valor;
      const parcelas = f?.data.parcelas ?? 1;
      if (parcelas > 1 || (f?.data.prazo_primeira ?? 0) > 0) {
        const { gerarParcelas } = await import('./financeiro.rules');
        for (const l of await gerarParcelas(ctx, { tipo: 'receita', total: valor, formaId: f.id, baseDate: today(), descricao: `PDV ${rec.code}`, origem: 'pdv', origem_id: rec.id, pessoa_id: d.cliente_id })) lancs.push(l.id);
      } else {
        lancs.push((await criarLancamento(ctx, { tipo: 'receita', descricao: `PDV ${rec.code}`, valor, vencimento: today(), pessoa_id: d.cliente_id, origem: 'pdv', origem_id: rec.id, forma_pagamento_id: f?.id, conta_id: f?.data.conta_id ?? cx.data.conta_id, quitado: true })).id);
      }
    }
    await ctx.erp.patchData(ctx, 'pdv-vendas', rec.id, { movimento_ids: movs, lancamento_ids: lancs });
    await ctx.erp.patchData(ctx, 'pdv-caixas', cx.id, { total_vendas: r2(Number(cx.data.total_vendas) + d.total), total_vendas_dinheiro: r2(Number(cx.data.total_vendas_dinheiro ?? 0) + dinheiro - d.troco) });
  },
  actions: {
    async cancelar(ctx, rec) {
      if (rec.data.status !== 'concluida') throw new ConflictException('Venda já cancelada');
      const [cx] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'pdv-caixas', [rec.data.caixa_id]);
      if (cx?.data.status === 'fechado') throw new ConflictException('Caixa já fechado');
      await estornarLancamentos(ctx, rec.data.lancamento_ids ?? [], { force: true });
      for (const id of rec.data.movimento_ids ?? []) await ctx.em.query(`UPDATE erp_records SET deleted_at=now() WHERE id=$1`, [id]);
      await ctx.erp.patchData(ctx, 'pdv-vendas', rec.id, { status: 'cancelada' });
      if (cx) await ctx.erp.patchData(ctx, 'pdv-caixas', cx.id, { total_vendas: r2(Number(cx.data.total_vendas) - Number(rec.data.total)) });
    },
  },
};
void addDays; void depositoPadrao; void estornarFaturamento;
void ({} as RuleCtx);
