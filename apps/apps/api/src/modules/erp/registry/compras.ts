import type { Field, Resource } from '../erp.types';
import { area, date, items, money, num, opts, ref, select, text, pct } from './dsl';

const itens = (cost = true): Field[] => [
  ref('produto_id', 'Produto', 'produtos', { required: true }), num('quantidade', 'Qtd.', { required: true, min: 0.001, default: 1 }),
  money('preco_unitario', cost ? 'Custo unit.' : 'Preço unit.', { required: true }), money('total', 'Total', { readOnly: true }),
];

export const COMPRAS: Resource[] = [
  {
    key: 'cotacoes', title: 'Cotações', singular: 'Cotação', module: 'compras',
    fields: [
      ref('fornecedor_id', 'Fornecedor', 'pessoas', { required: true, span: 2 }), date('data', 'Data', { required: true }), date('validade', 'Validade'),
      items('itens', 'Itens', itens(), { required: true, span: 4 }), money('total', 'Total', { readOnly: true }),
      select('status', 'Situação', [['aberta', 'Aberta'], ['aprovada', 'Aprovada'], ['rejeitada', 'Rejeitada']].map(([value, label]) => ({ value, label })), { readOnly: true, filter: true }),
      area('observacoes', 'Observações', { span: 4 }),
    ],
    columns: ['data', 'fornecedor_id', 'total', 'validade', 'status'], search: ['observacoes'], label: ['data'], status: 'status',
    actions: [
      { key: 'aprovar', label: 'Aprovar e gerar Ordem de Compra', when: { field: 'status', in: ['aberta'] } },
      { key: 'rejeitar', label: 'Rejeitar', danger: true, when: { field: 'status', in: ['aberta'] } },
    ],
  },
  {
    key: 'ordens-compra', title: 'Ordens de Compra', singular: 'Ordem de Compra', module: 'compras',
    fields: [
      ref('fornecedor_id', 'Fornecedor', 'pessoas', { required: true, span: 2 }), date('data', 'Data', { required: true }), date('previsao_entrega', 'Previsão de entrega'),
      items('itens', 'Itens', itens(), { required: true, span: 4 }), money('total', 'Total', { readOnly: true }),
      select('status', 'Situação', [['aprovada', 'Aprovada'], ['recebida', 'Recebida'], ['cancelada', 'Cancelada']].map(([value, label]) => ({ value, label })), { readOnly: true, filter: true }),
      ref('cotacao_id', 'Cotação de origem', 'cotacoes', { readOnly: true }), ref('nota_id', 'Nota de entrada', 'notas-entrada', { readOnly: true }),
      area('observacoes', 'Observações', { span: 4 }),
    ],
    columns: ['data', 'fornecedor_id', 'total', 'previsao_entrega', 'status'], search: ['observacoes'], label: ['data'], status: 'status',
    actions: [
      { key: 'gerar_nota', label: 'Receber (gerar Nota de Entrada)', when: { field: 'status', in: ['aprovada'] }, inputs: [ref('deposito_id', 'Depósito de entrada', 'depositos', { required: true }), text('numero', 'Número da NF'), ref('forma_pagamento_id', 'Forma de pagamento', 'formas-pagamento')] },
      { key: 'cancelar', label: 'Cancelar', danger: true, when: { field: 'status', in: ['aprovada'] } },
    ],
  },
  {
    key: 'notas-entrada', title: 'Notas de Entrada', singular: 'Nota de Entrada', module: 'compras',
    fields: [
      ref('fornecedor_id', 'Fornecedor', 'pessoas', { required: true, span: 2, section: 'Dados da nota' }),
      text('numero', 'Número da NF', { required: true, section: 'Dados da nota' }), text('serie', 'Série', { section: 'Dados da nota', maxLength: 3 }),
      text('chave_acesso', 'Chave de acesso (44 dígitos)', { span: 2, section: 'Dados da nota', maxLength: 44, unique: true }),
      date('data_emissao', 'Emissão', { required: true, section: 'Dados da nota' }), date('data_entrada', 'Entrada', { required: true, section: 'Dados da nota' }),
      ref('deposito_id', 'Depósito de entrada', 'depositos', { required: true, section: 'Dados da nota' }),
      ref('forma_pagamento_id', 'Forma de pagamento', 'formas-pagamento', { section: 'Dados da nota' }),
      ref('plano_conta_id', 'Plano de conta (despesa)', 'planos-contas', { section: 'Dados da nota' }),
      items('itens', 'Itens', itens(), { required: true, section: 'Itens', span: 4 }),
      money('frete', 'Frete', { default: 0, section: 'Totais' }), money('outras_despesas', 'Outras despesas', { default: 0, section: 'Totais' }),
      pct('desconto_pct', 'Desconto (%)', { default: 0, section: 'Totais' }), money('total', 'Total da nota', { readOnly: true, section: 'Totais' }),
      select('status', 'Situação', [['rascunho', 'Rascunho'], ['lancada', 'Lançada'], ['cancelada', 'Cancelada']].map(([value, label]) => ({ value, label })), { readOnly: true, section: 'Totais', filter: true }),
      area('observacoes', 'Observações', { span: 4, section: 'Totais' }),
    ],
    columns: ['data_entrada', 'numero', 'fornecedor_id', 'total', 'status'], search: ['numero', 'chave_acesso', 'observacoes'], label: ['numero'], status: 'status', defaultSort: 'data_entrada:desc',
    actions: [
      { key: 'lancar', label: 'Lançar (estoque + contas a pagar)', confirm: 'Lançar nota? Dá entrada no estoque e gera contas a pagar.', when: { field: 'status', in: ['rascunho'] } },
      { key: 'cancelar', label: 'Cancelar', danger: true, confirm: 'Cancelar nota? Estorna estoque e contas a pagar.', when: { field: 'status', in: ['rascunho', 'lancada'] } },
    ],
  },
  {
    key: 'notas-cnpj', title: 'Notas contra CNPJ', singular: 'Nota contra CNPJ', module: 'compras',
    fields: [
      text('chave_acesso', 'Chave de acesso', { required: true, maxLength: 44, unique: true, span: 2 }), text('emitente', 'Emitente', { span: 2 }),
      date('data_emissao', 'Emissão'), money('valor', 'Valor'),
      select('manifestacao', 'Manifestação do destinatário', [['pendente', 'Pendente'], ['ciencia', 'Ciência da operação'], ['confirmada', 'Confirmação da operação'], ['desconhecida', 'Desconhecimento'], ['nao_realizada', 'Operação não realizada']].map(([value, label]) => ({ value, label })), { default: 'pendente', filter: true }),
    ],
    columns: ['data_emissao', 'emitente', 'valor', 'manifestacao'], search: ['chave_acesso', 'emitente'], label: ['emitente'], defaultSort: 'data_emissao:desc',
  },
];
void opts; void text;
