import type { Resource } from '../erp.types';
import { area, bool, date, int, money, opts, ref, select, text } from './dsl';

const SIT = opts(['pendente', 'Pendente'], ['pago', 'Pago'], ['cancelado', 'Cancelado']);

export const FINANCEIRO: Resource[] = [
  {
    key: 'lancamentos', title: 'Lançamentos', singular: 'Lançamento', module: 'financeiro',
    fields: [
      select('tipo', 'Tipo', [{ value: 'receita', label: 'Receita' }, { value: 'despesa', label: 'Despesa' }], { required: true, section: 'Dados principais', filter: true }),
      text('descricao', 'Descrição', { required: true, span: 2, section: 'Dados principais' }),
      money('valor', 'Valor', { required: true, section: 'Dados principais' }),
      date('data_lancamento', 'Data do lançamento', { required: true, section: 'Dados principais' }),
      date('vencimento', 'Vencimento', { required: true, section: 'Dados principais', filter: true }),
      ref('pessoa_id', 'Cliente / Fornecedor', 'pessoas', { span: 2, section: 'Dados principais', filter: true }),
      text('documento', 'Documento', { section: 'Dados principais', maxLength: 60 }),
      ref('plano_conta_id', 'Plano de conta', 'planos-contas', { section: 'Classificação' }),
      ref('centro_custo_id', 'Centro de custos', 'centros-custos', { section: 'Classificação' }),
      ref('conta_id', 'Conta bancária', 'contas-bancarias', { section: 'Classificação', filter: true }),
      ref('forma_pagamento_id', 'Forma de pagamento', 'formas-pagamento', { section: 'Classificação' }),
      int('parcela_num', 'Parcela nº', { readOnly: true, min: 1, section: 'Classificação' }),
      int('parcela_total', 'Total de parcelas', { readOnly: true, min: 1, section: 'Classificação' }),
      select('situacao', 'Situação', SIT, { readOnly: true, section: 'Situação', filter: true }),
      date('data_quitacao', 'Data da quitação', { readOnly: true, section: 'Situação' }),
      money('valor_pago', 'Valor pago', { readOnly: true, section: 'Situação' }),
      select('origem', 'Origem', [['manual', 'Manual'], ['venda', 'Venda'], ['compra', 'Compra'], ['os', 'Ordem de Serviço'], ['contrato', 'Contrato'], ['devolucao', 'Devolução'], ['pdv', 'PDV']].map(([value, label]) => ({ value, label })), { readOnly: true, section: 'Situação' }),
      text('origem_id', 'Origem (id)', { readOnly: true, hidden: true }),
      bool('conciliado', 'Conciliado', { default: false, section: 'Situação' }),
      area('observacoes', 'Observações', { span: 4, section: 'Observações' }),
    ],
    columns: ['vencimento', 'tipo', 'descricao', 'pessoa_id', 'valor', 'situacao', 'conta_id', 'conciliado'],
    search: ['descricao', 'documento', 'observacoes'], label: ['descricao'], defaultSort: 'vencimento:asc', status: 'situacao',
    actions: [
      { key: 'quitar', label: 'Quitar', when: { field: 'situacao', in: ['pendente'] }, inputs: [ref('conta_id', 'Conta bancária', 'contas-bancarias', { required: true }), date('data', 'Data da quitação'), money('valor_pago', 'Valor pago (vazio = valor total)')] },
      { key: 'estornar', label: 'Estornar quitação', danger: true, confirm: 'Voltar este lançamento para pendente?', when: { field: 'situacao', in: ['pago'] } },
      { key: 'cancelar', label: 'Cancelar lançamento', danger: true, confirm: 'Cancelar este lançamento?', when: { field: 'situacao', in: ['pendente'] } },
    ],
  },
  {
    key: 'transferencias', title: 'Transferências Bancárias', singular: 'Transferência', module: 'financeiro',
    fields: [
      ref('conta_origem_id', 'Conta de origem', 'contas-bancarias', { required: true }), ref('conta_destino_id', 'Conta de destino', 'contas-bancarias', { required: true }),
      money('valor', 'Valor', { required: true }), date('data', 'Data', { required: true }), text('descricao', 'Descrição', { span: 4 }),
    ],
    columns: ['data', 'conta_origem_id', 'conta_destino_id', 'valor', 'descricao'], search: ['descricao'], label: ['data', 'valor'], defaultSort: 'data:desc',
  },
  {
    key: 'cheques', title: 'Controle de Cheque', singular: 'Cheque', module: 'financeiro',
    fields: [
      select('tipo', 'Tipo', [{ value: 'recebido', label: 'Recebido' }, { value: 'emitido', label: 'Emitido' }], { required: true, default: 'recebido', filter: true }),
      text('numero', 'Número', { required: true }), text('banco', 'Banco'), text('agencia', 'Agência'), text('conta', 'Conta'),
      ref('pessoa_id', 'Emitente / Beneficiário', 'pessoas', { span: 2 }), money('valor', 'Valor', { required: true }),
      date('bom_para', 'Bom para', { required: true }), ref('conta_id', 'Conta de depósito', 'contas-bancarias'),
      select('status', 'Situação', [['carteira', 'Em carteira'], ['compensado', 'Compensado'], ['devolvido', 'Devolvido'], ['cancelado', 'Cancelado']].map(([value, label]) => ({ value, label })), { readOnly: true, filter: true }),
      area('observacoes', 'Observações', { span: 4 }),
    ],
    columns: ['numero', 'tipo', 'pessoa_id', 'valor', 'bom_para', 'status'], search: ['numero', 'banco'], label: ['numero'], status: 'status',
    actions: [
      { key: 'compensar', label: 'Compensar', when: { field: 'status', in: ['carteira'] } },
      { key: 'devolver', label: 'Marcar devolvido', danger: true, when: { field: 'status', in: ['carteira', 'compensado'] } },
      { key: 'cancelar', label: 'Cancelar', danger: true, when: { field: 'status', in: ['carteira'] } },
    ],
  },
  {
    key: 'boletos', title: 'Boletos', singular: 'Boleto', module: 'financeiro',
    fields: [
      ref('lancamento_id', 'Lançamento (receita)', 'lancamentos', { required: true, span: 2 }), ref('conta_id', 'Conta / Banco', 'contas-bancarias', { required: true }),
      date('vencimento', 'Vencimento', { required: true }), money('valor', 'Valor', { readOnly: true }),
      text('nosso_numero', 'Nosso número', { readOnly: true }),
      select('status', 'Situação', [['gerado', 'Gerado'], ['registrado', 'Registrado'], ['pago', 'Pago'], ['cancelado', 'Cancelado']].map(([value, label]) => ({ value, label })), { readOnly: true }),
    ],
    columns: ['lancamento_id', 'vencimento', 'valor', 'nosso_numero', 'status'], search: ['nosso_numero'], label: ['nosso_numero'], status: 'status',
    actions: [{ key: 'cancelar', label: 'Cancelar boleto', danger: true, when: { field: 'status', in: ['gerado', 'registrado'] } }],
  },
  {
    key: 'boletos-remessas', title: 'Boletos Remessas', singular: 'Remessa de Boletos', module: 'financeiro', readOnly: true,
    fields: [ref('conta_id', 'Conta', 'contas-bancarias'), date('data', 'Data'), int('quantidade', 'Qtd. boletos'), text('arquivo', 'Arquivo'), text('status', 'Situação')],
    columns: ['data', 'conta_id', 'quantidade', 'arquivo', 'status'], search: ['arquivo'], label: ['arquivo'],
  },
  {
    key: 'pag-remessas', title: 'Pagamentos Remessas', singular: 'Remessa de Pagamentos', module: 'financeiro', readOnly: true,
    fields: [ref('conta_id', 'Conta', 'contas-bancarias'), date('data', 'Data'), int('quantidade', 'Qtd. pagamentos'), money('valor', 'Valor total'), text('status', 'Situação')],
    columns: ['data', 'conta_id', 'quantidade', 'valor', 'status'], search: [], label: ['data'],
  },
  {
    key: 'extrato-itens', title: 'Extrato Importado (OFX)', singular: 'Item de extrato', module: 'financeiro',
    fields: [
      ref('conta_id', 'Conta', 'contas-bancarias', { required: true }), date('data', 'Data', { required: true }), text('descricao', 'Descrição'),
      money('valor', 'Valor', { min: -1e12 }), text('fitid', 'ID da transação'),
      select('status', 'Conciliação', [['pendente', 'Pendente'], ['conciliado', 'Conciliado'], ['ignorado', 'Ignorado']].map(([value, label]) => ({ value, label })), { default: 'pendente', filter: true }),
      ref('lancamento_id', 'Lançamento conciliado', 'lancamentos'),
    ],
    columns: ['data', 'conta_id', 'descricao', 'valor', 'status'], search: ['descricao'], label: ['descricao'], status: 'status', defaultSort: 'data:desc',
    actions: [
      { key: 'ignorar', label: 'Ignorar', when: { field: 'status', in: ['pendente'] } },
      { key: 'gerar_lancamento', label: 'Criar lançamento e conciliar', when: { field: 'status', in: ['pendente'] } },
    ],
  },
];
