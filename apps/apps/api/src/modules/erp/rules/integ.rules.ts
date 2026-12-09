import { BadRequestException, ConflictException } from '@nestjs/common';
import { ErpJob } from '@repo/shared';
import type { ResourceRules } from './rule.types';
import { r2, today } from '../lib/finance';
import { JobsService } from '../jobs.service';

export const lojasRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    const dup = await ctx.erp.all(ctx.em, ctx.tenantId, 'integ-lojas', `AND data->>'canal'=$3 AND data->>'shop_id'=$4 ${existing ? `AND id<>'${existing.id}'` : ''}`, [d.canal, d.shop_id]);
    if (dup.length) throw new ConflictException('Esta loja já está cadastrada neste canal');
    d.conexao = existing?.data.conexao ?? 'nao_configurada';
    d.ultima_sync = existing?.data.ultima_sync;
    return d;
  },
};

export const anunciosRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    const dup = await ctx.erp.all(ctx.em, ctx.tenantId, 'integ-produtos', `AND data->>'loja_id'=$3 AND data->>'sku_externo'=$4 ${existing ? `AND id<>'${existing.id}'` : ''}`, [d.loja_id, d.sku_externo]);
    if (dup.length) throw new ConflictException('Este SKU do canal já está vinculado a outro produto nesta loja');
    d.situacao = existing?.data.situacao ?? 'pendente';
    return d;
  },
};

export const pedidosImportadosRules: ResourceRules = {
  beforeSave(_c, d, existing) {
    d.situacao = existing?.data.situacao ?? 'importado';
    d.total = r2((d.itens ?? []).reduce((a: number, i: any) => a + i.quantidade * i.preco_unitario, 0)) || d.total;
    return d;
  },
  lockedReason: (r) => (r.data.situacao === 'convertido' ? 'Pedido já convertido em pedido do ERP.' : null),
  actions: {
    /** Converte o pedido do marketplace em pedido de venda (preços do canal, depósito/forma da loja). */
    async converter(ctx, rec) {
      const d = rec.data;
      if (d.situacao === 'convertido') throw new ConflictException('Pedido já convertido');
      const [loja] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'integ-lojas', [d.loja_id]);
      if (!loja) throw new BadRequestException('Loja não encontrada');
      const anuncios = await ctx.erp.all(ctx.em, ctx.tenantId, 'integ-produtos', `AND data->>'loja_id'=$3`, [d.loja_id]);
      const porSku = new Map(anuncios.map((a) => [a.data.sku_externo, a.data.produto_id]));
      const faltam = (d.itens ?? []).filter((i: any) => !porSku.has(i.sku_externo)).map((i: any) => i.sku_externo);
      if (faltam.length) throw new BadRequestException(`SKU(s) sem vínculo com produto: ${faltam.join(', ')} (cadastre em Meus Produtos)`);
      if (!(d.itens ?? []).length) throw new BadRequestException('Pedido sem itens');
      let clienteId: string | undefined;
      const doc = String(d.cliente_documento ?? '').replace(/\D/g, '');
      if (doc) {
        const [ex] = await ctx.erp.all(ctx.em, ctx.tenantId, 'pessoas', `AND data->>'documento'=$3`, [doc]);
        clienteId = ex?.id ?? (await ctx.erp.createIn(ctx, 'pessoas', { tipo_pessoa: doc.length === 14 ? 'J' : 'F', nome: d.cliente_nome || `Cliente ${d.pedido_externo}`, documento: doc, rotulos: ['cliente'] })).id;
      }
      if (!clienteId) throw new BadRequestException('Informe o CPF/CNPJ do cliente para converter o pedido');
      const venda = await ctx.erp.createIn(ctx, 'vendas', {
        tipo_doc: 'pedido', data: d.data ?? today(), cliente_id: clienteId, deposito_id: loja.data.deposito_id, forma_pagamento_id: loja.data.forma_pagamento_id,
        tabela_preco_id: loja.data.tabela_preco_id, observacoes: `${loja.data.canal} · pedido ${d.pedido_externo}`,
        itens: d.itens.map((i: any) => ({ produto_id: porSku.get(i.sku_externo), quantidade: i.quantidade, preco_unitario: i.preco_unitario, desconto_pct: 0 })),
      });
      await ctx.erp.patchData(ctx, 'integ-pedidos', rec.id, { situacao: 'convertido', venda_id: venda.id, erro: null });
      await ctx.erp.createIn(ctx, 'logs-vendas', { data: today(), origem: loja.data.canal, pedido_externo: d.pedido_externo, mensagem: `Convertido no pedido ${venda.code}`, situacao: 'sucesso' }, { skipValidate: true });
      return { venda_id: venda.id, code: venda.code };
    },
  },
};

export const syncRules: ResourceRules = {
  actions: {
    async reprocessar(ctx, rec) {
      await ctx.erp.patchData(ctx, 'integ-sync', rec.id, { situacao: 'pendente', erro: null });
      await ctx.erp.svc(JobsService).enqueue(ctx.tenantId, ctx.userId, ErpJob.IntegrationSync, `Reprocessar sincronização ${rec.data.referencia ?? ''}`.trim(), { syncId: rec.id }, { delay: 2500 });
      return { ok: true };
    },
  },
};
