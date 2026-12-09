import type { Field, Resource } from '../erp.types';
import { active, area, bool, date, int, items, money, num, opts, pct, ref, select, simple, text } from './dsl';

const itemFields = (servicos = false): Field[] => [
  ref('produto_id', servicos ? 'Produto / Serviço' : 'Produto', 'produtos', { required: true }),
  num('quantidade', 'Qtd.', { required: true, min: 0.001, default: 1 }),
  money('preco_unitario', 'Preço unit.'),
  pct('desconto_pct', 'Desc. %', { default: 0 }),
  money('total', 'Total', { readOnly: true }),
];

const VENDA_STATUS = opts(['orcamento', 'Orçamento'], ['aberto', 'Pedido Aberto'], ['faturado', 'Pedido Faturado'], ['cancelado', 'Cancelado']);
const OS_STATUS = opts(['aberta', 'Aberta'], ['em_andamento', 'Em andamento'], ['concluida', 'Concluída'], ['faturada', 'Faturada'], ['cancelada', 'Cancelada']);

const totals = (): Field[] => [
  money('subtotal', 'Subtotal', { readOnly: true, section: 'Totais' }),
  pct('desconto_pct', 'Desconto geral (%)', { default: 0, section: 'Totais' }),
  money('frete', 'Frete', { default: 0, section: 'Totais' }),
  money('outras_despesas', 'Outras despesas', { default: 0, section: 'Totais' }),
  money('total', 'Total', { readOnly: true, section: 'Totais' }),
];

export const VENDAS: Resource[] = [
  {
    key: 'vendas', title: 'Pedidos e Orçamentos', singular: 'Pedido', module: 'vendas',
    fields: [
      select('tipo_doc', 'Tipo', [{ value: 'orcamento', label: 'Orçamento' }, { value: 'pedido', label: 'Pedido' }], { required: true, default: 'pedido', section: 'Dados principais', filter: true }),
      select('status', 'Status do sistema', VENDA_STATUS, { readOnly: true, section: 'Dados principais', filter: true }),
      ref('cliente_id', 'Cliente', 'pessoas', { required: true, span: 2, section: 'Dados principais', filter: true }),
      ref('vendedor_id', 'Vendedor', 'pessoas', { section: 'Dados principais', filter: true }),
      ref('empresa_id', 'Empresa', 'empresas', { section: 'Dados principais' }),
      date('data', 'Data', { required: true, section: 'Dados principais', filter: true }),
      date('previsao_entrega', 'Previsão de entrega', { section: 'Dados principais' }),
      ref('forma_pagamento_id', 'Forma de pagamento', 'formas-pagamento', { section: 'Dados principais' }),
      ref('tabela_preco_id', 'Tabela de preços', 'tabelas-precos', { section: 'Dados principais' }),
      ref('deposito_id', 'Depósito de saída', 'depositos', { section: 'Dados principais' }),
      ref('vale_id', 'Vale de crédito', 'vales', { section: 'Dados principais' }),
      items('itens', 'Itens', itemFields(true), { required: true, section: 'Itens', span: 4 }),
      ...totals(),
      money('vale_abatido', 'Vale abatido', { readOnly: true, section: 'Totais' }),
      area('observacoes', 'Observações', { span: 4, section: 'Observações' }),
      text('origem', 'Origem', { readOnly: true, hidden: true }),
      date('data_faturamento', 'Data de faturamento', { readOnly: true, hidden: true }),
    ],
    columns: ['data', 'tipo_doc', 'status', 'cliente_id', 'total', 'vendedor_id', 'data_faturamento'],
    search: ['observacoes'], label: ['data'], defaultSort: 'code:desc', status: 'status',
    actions: [
      { key: 'aprovar', label: 'Aprovar orçamento (virar pedido)', when: { field: 'status', in: ['orcamento'] } },
      { key: 'faturar', label: 'Faturar', confirm: 'Faturar este pedido? Baixa o estoque e gera os recebimentos.', when: { field: 'status', in: ['aberto'] } },
      { key: 'gerar_nfe', label: 'Gerar NF-e (rascunho)', when: { field: 'status', in: ['faturado'] } },
      { key: 'duplicar', label: 'Duplicar como orçamento' },
      { key: 'cancelar', label: 'Cancelar', danger: true, confirm: 'Cancelar este documento? Se faturado, estorna estoque e recebimentos.', when: { field: 'status', in: ['orcamento', 'aberto', 'faturado'] } },
    ],
  },
  {
    key: 'ordens-servico', title: 'Ordens de Serviço', singular: 'Ordem de Serviço', module: 'servicos',
    fields: [
      select('status', 'Status do sistema', OS_STATUS, { readOnly: true, section: 'Dados principais', filter: true }),
      ref('cliente_id', 'Cliente', 'pessoas', { required: true, span: 2, section: 'Dados principais', filter: true }),
      ref('tecnico_id', 'Técnico', 'pessoas', { section: 'Dados principais' }),
      ref('classificacao_id', 'Classificação', 'os-classificacoes', { section: 'Dados principais' }),
      ref('equipamento_id', 'Equipamento', 'equipamentos', { section: 'Dados principais' }),
      date('data', 'Data de abertura', { required: true, section: 'Dados principais' }),
      date('previsao', 'Previsão de conclusão', { section: 'Dados principais' }),
      ref('forma_pagamento_id', 'Forma de pagamento', 'formas-pagamento', { section: 'Dados principais' }),
      ref('deposito_id', 'Depósito (peças)', 'depositos', { section: 'Dados principais' }),
      area('defeito', 'Defeito relatado', { span: 4, section: 'Atendimento' }),
      area('laudo', 'Laudo técnico / serviço executado', { span: 4, section: 'Atendimento' }),
      ref('checklist_id', 'Checklist', 'checklists', { section: 'Atendimento' }),
      items('itens', 'Peças e serviços', itemFields(true), { section: 'Itens', span: 4 }),
      ...totals(),
      area('observacoes', 'Observações', { span: 4, section: 'Observações' }),
      date('data_faturamento', 'Data de faturamento', { readOnly: true, hidden: true }),
    ],
    columns: ['code', 'data', 'status', 'cliente_id', 'tecnico_id', 'classificacao_id', 'total'],
    search: ['defeito', 'laudo'], label: ['data'], defaultSort: 'code:desc', status: 'status',
    actions: [
      { key: 'iniciar', label: 'Iniciar atendimento', when: { field: 'status', in: ['aberta'] } },
      { key: 'concluir', label: 'Concluir', when: { field: 'status', in: ['aberta', 'em_andamento'] } },
      { key: 'faturar', label: 'Faturar', confirm: 'Faturar esta OS?', when: { field: 'status', in: ['concluida'] } },
      { key: 'cancelar', label: 'Cancelar', danger: true, confirm: 'Cancelar esta OS?', when: { field: 'status', in: ['aberta', 'em_andamento', 'concluida', 'faturada'] } },
    ],
  },
  {
    key: 'os-avulsas', title: 'OS Avulsas', singular: 'OS Avulsa', module: 'servicos',
    fields: [
      ref('cliente_id', 'Cliente', 'pessoas', { required: true, span: 2 }), date('data', 'Data', { required: true }),
      text('descricao', 'Serviço', { required: true, span: 4 }), money('valor', 'Valor', { required: true }),
      select('status', 'Situação', [['aberta', 'Aberta'], ['concluida', 'Concluída'], ['cancelada', 'Cancelada']].map(([value, label]) => ({ value, label })), { default: 'aberta', filter: true }),
      area('observacoes', 'Observações', { span: 4 }),
    ],
    columns: ['data', 'cliente_id', 'descricao', 'valor', 'status'], search: ['descricao'], label: ['descricao'], status: 'status',
  },
  simple('os-classificacoes', 'Classificações de OS', 'Classificação', 'servicos', [{ key: 'cor', label: 'Cor', type: 'color' }]),
  {
    key: 'checklists', title: 'Checklists', singular: 'Checklist', module: 'servicos',
    fields: [text('nome', 'Nome', { required: true, span: 2 }), items('itens', 'Itens', [text('descricao', 'Descrição', { required: true }), bool('obrigatorio', 'Obrigatório', { default: false })], { span: 4 }), active()],
    columns: ['nome', 'itens', 'ativo'], search: ['nome'], label: 'nome', defaultSort: 'nome:asc',
  },
  {
    key: 'vales', title: 'Vales de Crédito', singular: 'Vale de Crédito', module: 'vendas',
    fields: [
      ref('cliente_id', 'Cliente', 'pessoas', { required: true, span: 2 }), money('valor', 'Valor', { required: true }),
      money('saldo', 'Saldo', { readOnly: true }), date('validade', 'Validade'),
      select('origem', 'Origem', [['manual', 'Manual'], ['devolucao', 'Devolução']].map(([value, label]) => ({ value, label })), { readOnly: true }),
      area('observacoes', 'Observações', { span: 4 }),
    ],
    columns: ['cliente_id', 'valor', 'saldo', 'validade', 'origem'], search: ['observacoes'], label: ['valor'],
  },
  {
    key: 'devolucoes', title: 'Devoluções', singular: 'Devolução', module: 'vendas',
    fields: [
      ref('venda_id', 'Pedido faturado', 'vendas', { required: true, span: 2 }), date('data', 'Data', { required: true }),
      select('destino', 'Destino do valor', [{ value: 'vale', label: 'Gerar vale de crédito' }, { value: 'estorno', label: 'Devolver em dinheiro (conta a pagar)' }], { required: true, default: 'vale' }),
      ref('deposito_id', 'Depósito de retorno', 'depositos', { required: true }),
      items('itens', 'Itens devolvidos', [ref('produto_id', 'Produto', 'produtos', { required: true }), num('quantidade', 'Qtd.', { required: true, min: 0.001 })], { required: true, span: 4 }),
      text('motivo', 'Motivo', { span: 4 }), money('valor', 'Valor devolvido', { readOnly: true }),
      ref('cliente_id', 'Cliente', 'pessoas', { readOnly: true, hidden: true }),
    ],
    columns: ['data', 'venda_id', 'cliente_id', 'valor', 'destino', 'motivo'], search: ['motivo'], label: ['data', 'valor'],
  },
  {
    key: 'agrupamentos', title: 'Agrupamento de Pedidos', singular: 'Agrupamento', module: 'vendas',
    fields: [
      ref('cliente_id', 'Cliente', 'pessoas', { required: true, span: 2 }), date('data', 'Data', { required: true }),
      ref('forma_pagamento_id', 'Forma de pagamento', 'formas-pagamento', { required: true }),
      items('pedidos', 'Pedidos', [ref('venda_id', 'Pedido', 'vendas', { required: true })], { required: true, span: 4 }),
      money('total', 'Total', { readOnly: true }),
      select('status', 'Situação', [['aberto', 'Aberto'], ['faturado', 'Faturado']].map(([value, label]) => ({ value, label })), { readOnly: true }),
    ],
    columns: ['data', 'cliente_id', 'total', 'status'], search: [], label: ['data', 'total'], status: 'status',
    actions: [{ key: 'faturar', label: 'Faturar agrupamento', when: { field: 'status', in: ['aberto'] }, confirm: 'Faturar todos os pedidos do agrupamento em um único recebimento?' }],
  },
  {
    key: 'consignados', title: 'Consignado', singular: 'Consignação', module: 'vendas',
    fields: [
      ref('cliente_id', 'Cliente', 'pessoas', { required: true, span: 2 }), date('data_saida', 'Data de saída', { required: true }), date('previsao_retorno', 'Previsão de retorno'),
      ref('deposito_id', 'Depósito', 'depositos', { required: true }),
      items('itens', 'Itens enviados', [ref('produto_id', 'Produto', 'produtos', { required: true }), num('quantidade', 'Enviada', { required: true, min: 0.001 }), money('preco_unitario', 'Preço unit.')], { required: true, span: 4 }),
      select('status', 'Situação', [['aberto', 'Em aberto'], ['acertado', 'Acertado']].map(([value, label]) => ({ value, label })), { readOnly: true }),
      ref('pedido_id', 'Pedido gerado', 'vendas', { readOnly: true }),
    ],
    columns: ['data_saida', 'cliente_id', 'previsao_retorno', 'status'], search: [], label: ['data_saida'], status: 'status',
    actions: [{ key: 'acertar', label: 'Acertar consignação (informar vendidos/devolvidos)', when: { field: 'status', in: ['aberto'] }, inputs: [items('itens', 'Acerto', [ref('produto_id', 'Produto', 'produtos', { required: true }), num('vendida', 'Vendida', { required: true, default: 0, min: 0 }), num('devolvida', 'Devolvida', { required: true, default: 0, min: 0 })], { span: 4 })], prefill: { itens: { from: 'itens', pick: ['produto_id'] } } }],
  },
  {
    key: 'promocoes', title: 'Configurar Promoções', singular: 'Promoção', module: 'vendas',
    fields: [
      text('nome', 'Nome', { required: true, span: 2 }), date('inicio', 'Início', { required: true }), date('fim', 'Fim', { required: true }),
      select('tipo', 'Tipo', [{ value: 'percentual', label: 'Desconto %' }, { value: 'preco_fixo', label: 'Preço fixo' }], { required: true, default: 'percentual' }),
      num('valor', 'Valor (% ou R$)', { required: true, min: 0 }),
      items('produtos', 'Produtos', [ref('produto_id', 'Produto', 'produtos', { required: true })], { span: 4 }), active(),
    ],
    columns: ['nome', 'inicio', 'fim', 'tipo', 'valor', 'ativo'], search: ['nome'], label: 'nome', defaultSort: 'inicio:desc',
  },
  {
    key: 'pdv-caixas', title: 'Caixas do PDV', singular: 'Caixa', module: 'vendas',
    fields: [
      ref('operador_id', 'Operador', 'pessoas', { required: true }), text('identificacao', 'Caixa', { required: true, default: 'CAIXA 01' }),
      ref('deposito_id', 'Depósito', 'depositos', { required: true }), ref('conta_id', 'Conta (caixa)', 'contas-bancarias', { required: true }),
      money('valor_abertura', 'Valor de abertura', { default: 0 }), money('valor_fechamento', 'Valor contado no fechamento', { readOnly: true }),
      money('total_vendas', 'Total de vendas', { readOnly: true }), money('diferenca', 'Diferença', { readOnly: true }),
      select('status', 'Situação', [['aberto', 'Aberto'], ['fechado', 'Fechado']].map(([value, label]) => ({ value, label })), { readOnly: true }),
    ],
    columns: ['identificacao', 'operador_id', 'valor_abertura', 'total_vendas', 'status'], search: ['identificacao'], label: ['identificacao'], status: 'status',
    actions: [{ key: 'fechar', label: 'Fechar caixa', when: { field: 'status', in: ['aberto'] }, inputs: [money('valor_fechamento', 'Valor contado no caixa', { required: true })] }],
  },
  {
    key: 'pdv-vendas', title: 'PDV', singular: 'Venda PDV', module: 'vendas',
    fields: [
      ref('caixa_id', 'Caixa', 'pdv-caixas', { required: true }), ref('cliente_id', 'Cliente', 'pessoas'),
      items('itens', 'Itens', itemFields(), { required: true, span: 4 }),
      items('pagamentos', 'Pagamentos', [ref('forma_pagamento_id', 'Forma', 'formas-pagamento', { required: true }), money('valor', 'Valor', { required: true })], { required: true, span: 4 }),
      pct('desconto_pct', 'Desconto (%)', { default: 0 }), money('subtotal', 'Subtotal', { readOnly: true }), money('total', 'Total', { readOnly: true }), money('troco', 'Troco', { readOnly: true }),
      select('status', 'Situação', [['concluida', 'Concluída'], ['cancelada', 'Cancelada']].map(([value, label]) => ({ value, label })), { readOnly: true }),
      date('data', 'Data', { readOnly: true }),
    ],
    columns: ['data', 'caixa_id', 'cliente_id', 'total', 'status'], search: [], label: ['data', 'total'], status: 'status',
    actions: [{ key: 'cancelar', label: 'Cancelar venda', danger: true, confirm: 'Cancelar esta venda? O estoque e o recebimento são estornados.', when: { field: 'status', in: ['concluida'] } }],
  },
];
void int;
