import type { Resource } from '../erp.types';
import { active, area, bool, cep, cnpj, cpf, date, email, int, items, money, multi, num, opts, pct, phone, ref, select, simple, text } from './dsl';
import { endereco } from './cadastros';

const sel = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

export const CONFIG: Resource[] = [
  {
    key: 'config-erp', title: 'Configurações do ERP', singular: 'Configuração', module: 'configuracoes', singleton: true, noCode: true,
    fields: [
      bool('estoque_negativo', 'Permitir estoque negativo', { default: false, section: 'Estoque', help: 'Permite vender/movimentar além do saldo' }),
      ref('deposito_padrao_id', 'Depósito padrão', 'depositos', { section: 'Estoque' }),
      int('validade_orcamento_dias', 'Validade padrão do orçamento (dias)', { default: 15, min: 1, section: 'Vendas' }),
      ref('forma_pagamento_padrao_id', 'Forma de pagamento padrão', 'formas-pagamento', { section: 'Vendas' }),
      ref('plano_conta_receita_id', 'Plano de conta padrão (receitas)', 'planos-contas', { section: 'Financeiro' }),
      ref('plano_conta_despesa_id', 'Plano de conta padrão (despesas)', 'planos-contas', { section: 'Financeiro' }),
      ref('conta_padrao_id', 'Conta bancária padrão', 'contas-bancarias', { section: 'Financeiro' }),
      pct('juros_mora_mensal', 'Juros de mora (% ao mês)', { default: 1, section: 'Financeiro' }),
      pct('multa_atraso', 'Multa por atraso (%)', { default: 2, section: 'Financeiro' }),
      text('nome_exibicao', 'Nome exibido nos documentos', { section: 'Geral', span: 2 }),
    ],
    columns: [], search: [], label: 'nome_exibicao',
  },
  { key: 'logs-usuarios', title: 'Logs de Usuários', singular: 'Log', module: 'configuracoes', readOnly: true, source: 'audit', fields: [], columns: [], search: [], label: 'summary' },
  { key: 'os-logs', title: "Log's Ordem de Serviço", singular: 'Log', module: 'servicos', readOnly: true, source: 'audit', fields: [], columns: [], search: [], label: 'summary' },
];

export const RH: Resource[] = [
  {
    key: 'colaboradores', title: 'Colaboradores', singular: 'Colaborador', module: 'rh',
    fields: [
      text('nome', 'Nome', { required: true, span: 2, section: 'Dados pessoais' }), cpf('cpf', 'CPF', { required: true, unique: true, section: 'Dados pessoais' }), text('rg', 'RG', { section: 'Dados pessoais' }),
      date('data_nascimento', 'Nascimento', { section: 'Dados pessoais' }), email('email', 'E-mail', { section: 'Dados pessoais' }), phone('telefone', 'Telefone', { section: 'Dados pessoais' }),
      ref('profissao_id', 'Profissão / Cargo', 'profissoes', { section: 'Contrato' }), ref('departamento_id', 'Departamento', 'departamentos', { section: 'Contrato' }),
      ref('tipo_id', 'Tipo', 'tipo-colab', { section: 'Contrato' }), ref('categoria_id', 'Categoria', 'cat-colab', { section: 'Contrato' }), ref('expediente_id', 'Expediente', 'expedientes', { section: 'Contrato' }),
      date('data_admissao', 'Admissão', { required: true, section: 'Contrato' }), date('data_demissao', 'Demissão', { section: 'Contrato' }), money('salario', 'Salário', { section: 'Contrato' }),
      ref('pessoa_id', 'Cadastro de pessoa (vendedor/técnico)', 'pessoas', { section: 'Contrato' }),
      ...endereco(), active(),
    ],
    columns: ['nome', 'cpf', 'profissao_id', 'departamento_id', 'data_admissao', 'ativo'], search: ['nome', 'cpf', 'email'], label: 'nome', defaultSort: 'nome:asc',
  },
  simple('departamentos', 'Departamentos', 'Departamento', 'rh'),
  simple('tipo-colab', 'Tipo de Colaboradores', 'Tipo de Colaborador', 'rh'),
  simple('cat-colab', 'Categoria de Colaboradores', 'Categoria de Colaborador', 'rh'),
  simple('profissoes', 'Profissões', 'Profissão', 'rh', [text('cbo', 'CBO', { maxLength: 7 })]),
  {
    key: 'expedientes', title: 'Expedientes', singular: 'Expediente', module: 'rh', simple: true,
    fields: [
      text('nome', 'Nome', { required: true, span: 2 }),
      multi('dias', 'Dias da semana', sel([['0', 'Dom'], ['1', 'Seg'], ['2', 'Ter'], ['3', 'Qua'], ['4', 'Qui'], ['5', 'Sex'], ['6', 'Sáb']]), { required: true }),
      text('entrada', 'Entrada (HH:MM)', { required: true, maxLength: 5 }), text('saida', 'Saída (HH:MM)', { required: true, maxLength: 5 }),
      text('intervalo_inicio', 'Início do intervalo', { maxLength: 5 }), text('intervalo_fim', 'Fim do intervalo', { maxLength: 5 }), active(),
    ],
    columns: ['nome', 'dias', 'entrada', 'saida', 'ativo'], search: ['nome'], label: 'nome',
  },
];

export const FROTA: Resource[] = [
  {
    key: 'veiculos', title: 'Veículos', singular: 'Veículo', module: 'frota',
    fields: [
      text('placa', 'Placa', { required: true, unique: true, maxLength: 8 }), text('descricao', 'Descrição', { required: true, span: 2 }),
      text('marca', 'Marca'), text('modelo', 'Modelo'), int('ano_fabricacao', 'Ano fabricação', { min: 1950, max: 2100 }), int('ano_modelo', 'Ano modelo', { min: 1950, max: 2100 }),
      text('renavam', 'RENAVAM', { maxLength: 11 }), text('chassi', 'Chassi', { maxLength: 17 }), text('cor', 'Cor'),
      select('combustivel', 'Combustível', sel([['gasolina', 'Gasolina'], ['etanol', 'Etanol'], ['flex', 'Flex'], ['diesel', 'Diesel'], ['gnv', 'GNV'], ['eletrico', 'Elétrico']])),
      int('km_atual', 'Quilometragem atual', { min: 0 }), ref('motorista_id', 'Motorista', 'pessoas'), ref('empresa_id', 'Empresa', 'empresas'),
      date('licenciamento_vencimento', 'Vencimento do licenciamento'), date('seguro_vencimento', 'Vencimento do seguro'), area('observacoes', 'Observações', { span: 4 }), active(),
    ],
    columns: ['placa', 'descricao', 'marca', 'modelo', 'km_atual', 'motorista_id', 'ativo'], search: ['placa', 'descricao', 'modelo', 'chassi'], label: ['placa', 'descricao'], defaultSort: 'placa:asc',
  },
];

export const CONTRATOS: Resource[] = [
  simple('tipos-contratos', 'Tipos de Contratos', 'Tipo de Contrato', 'contratos'),
  {
    key: 'contratos', title: 'Contratos', singular: 'Contrato', module: 'contratos',
    fields: [
      ref('cliente_id', 'Cliente', 'pessoas', { required: true, span: 2, section: 'Dados principais', filter: true }),
      ref('tipo_id', 'Tipo de contrato', 'tipos-contratos', { section: 'Dados principais' }), text('descricao', 'Objeto / descrição', { required: true, span: 3, section: 'Dados principais' }),
      date('inicio', 'Início', { required: true, section: 'Vigência e cobrança' }), date('fim', 'Fim', { section: 'Vigência e cobrança' }),
      money('valor', 'Valor por período', { required: true, section: 'Vigência e cobrança' }),
      select('periodicidade', 'Periodicidade', sel([['mensal', 'Mensal'], ['bimestral', 'Bimestral'], ['trimestral', 'Trimestral'], ['semestral', 'Semestral'], ['anual', 'Anual']]), { required: true, default: 'mensal', section: 'Vigência e cobrança' }),
      int('dia_vencimento', 'Dia do vencimento', { required: true, default: 10, min: 1, max: 28, section: 'Vigência e cobrança' }),
      ref('forma_pagamento_id', 'Forma de pagamento', 'formas-pagamento', { section: 'Vigência e cobrança' }), ref('plano_conta_id', 'Plano de conta', 'planos-contas', { section: 'Vigência e cobrança' }),
      pct('reajuste_pct', 'Reajuste anual (%)', { default: 0, section: 'Vigência e cobrança' }),
      select('status', 'Situação', sel([['ativo', 'Ativo'], ['suspenso', 'Suspenso'], ['encerrado', 'Encerrado']]), { readOnly: true, section: 'Situação', filter: true }),
      date('proxima_cobranca', 'Próxima cobrança', { readOnly: true, section: 'Situação' }),
      area('observacoes', 'Observações', { span: 4, section: 'Situação' }),
    ],
    columns: ['cliente_id', 'descricao', 'valor', 'periodicidade', 'proxima_cobranca', 'status'], search: ['descricao', 'observacoes'], label: ['descricao'], status: 'status',
    actions: [
      { key: 'gerar_cobranca', label: 'Gerar cobrança agora', when: { field: 'status', in: ['ativo'] } },
      { key: 'suspender', label: 'Suspender', when: { field: 'status', in: ['ativo'] } },
      { key: 'reativar', label: 'Reativar', when: { field: 'status', in: ['suspenso'] } },
      { key: 'encerrar', label: 'Encerrar', danger: true, confirm: 'Encerrar este contrato?', when: { field: 'status', in: ['ativo', 'suspenso'] } },
    ],
  },
];

export const EXPEDICAO: Resource[] = [
  {
    key: 'ordens-exp', title: 'Ordens de Expedição', singular: 'Ordem de Expedição', module: 'expedicao',
    fields: [
      ref('venda_id', 'Pedido faturado', 'vendas', { required: true, span: 2 }), ref('cliente_id', 'Cliente', 'pessoas', { readOnly: true }),
      ref('transportadora_id', 'Transportadora', 'pessoas'), date('data', 'Data', { required: true }),
      int('volumes', 'Volumes', { default: 1, min: 1 }), num('peso_kg', 'Peso (kg)', { min: 0 }), text('codigo_rastreio', 'Código de rastreio'),
      select('status', 'Situação', sel([['separacao', 'Em separação'], ['despachada', 'Despachada'], ['entregue', 'Entregue'], ['cancelada', 'Cancelada']]), { default: 'separacao', filter: true }),
      area('observacoes', 'Observações', { span: 4 }),
    ],
    columns: ['code', 'data', 'venda_id', 'cliente_id', 'transportadora_id', 'volumes', 'status'], search: ['codigo_rastreio', 'observacoes'], label: ['data'], status: 'status',
    actions: [
      { key: 'despachar', label: 'Despachar', when: { field: 'status', in: ['separacao'] } },
      { key: 'entregar', label: 'Marcar entregue', when: { field: 'status', in: ['despachada'] } },
      { key: 'cancelar', label: 'Cancelar', danger: true, when: { field: 'status', in: ['separacao', 'despachada'] } },
    ],
  },
];

const CANAIS = sel([['shopee', 'Shopee'], ['tiktok', 'TikTok Shop']]);
export const INTEGRACOES: Resource[] = [
  {
    key: 'integ-lojas', title: 'Minhas Lojas', singular: 'Loja', module: 'integracoes',
    fields: [
      text('nome', 'Nome da loja', { required: true, span: 2 }), select('canal', 'Canal', CANAIS, { required: true, filter: true }),
      text('shop_id', 'ID da loja no canal', { required: true }), ref('deposito_id', 'Depósito de estoque', 'depositos', { required: true }),
      ref('tabela_preco_id', 'Tabela de preços', 'tabelas-precos'), ref('forma_pagamento_id', 'Forma de pagamento dos pedidos', 'formas-pagamento'),
      bool('sync_estoque', 'Sincronizar estoque', { default: true }), bool('sync_pedidos', 'Importar pedidos', { default: true }),
      select('conexao', 'Conexão', sel([['nao_configurada', 'Não configurada'], ['conectada', 'Conectada'], ['erro', 'Com erro']]), { readOnly: true }),
      date('ultima_sync', 'Última sincronização', { readOnly: true }), active(),
    ],
    columns: ['nome', 'canal', 'shop_id', 'conexao', 'ultima_sync', 'ativo'], search: ['nome', 'shop_id'], label: 'nome', status: 'conexao',
    actions: [{ key: 'sincronizar', label: 'Sincronizar agora' }],
  },
  {
    key: 'integ-produtos', title: 'Meus Produtos (anúncios)', singular: 'Anúncio', module: 'integracoes',
    fields: [
      ref('loja_id', 'Loja', 'integ-lojas', { required: true, filter: true }), ref('produto_id', 'Produto', 'produtos', { required: true, span: 2 }),
      text('sku_externo', 'ID/SKU no canal', { required: true }), money('preco', 'Preço anunciado'), bool('sync_estoque', 'Sincronizar estoque', { default: true }),
      select('situacao', 'Situação', sel([['pendente', 'Pendente'], ['sincronizado', 'Sincronizado'], ['erro', 'Erro']]), { readOnly: true }),
    ],
    columns: ['loja_id', 'produto_id', 'sku_externo', 'preco', 'situacao'], search: ['sku_externo'], label: ['sku_externo'], status: 'situacao',
  },
  {
    key: 'integ-pedidos', title: 'Meus Pedidos (importados)', singular: 'Pedido importado', module: 'integracoes',
    fields: [
      ref('loja_id', 'Loja', 'integ-lojas', { required: true, filter: true }), text('pedido_externo', 'Pedido no canal', { required: true }), date('data', 'Data'),
      text('cliente_nome', 'Cliente'), text('cliente_documento', 'CPF/CNPJ'), money('total', 'Total'),
      items('itens', 'Itens', [text('sku_externo', 'SKU no canal', { required: true }), num('quantidade', 'Qtd.', { required: true }), money('preco_unitario', 'Preço unit.', { required: true })], { span: 4 }),
      select('situacao', 'Situação', sel([['importado', 'Importado'], ['convertido', 'Convertido em pedido'], ['erro', 'Erro']]), { readOnly: true, filter: true }),
      ref('venda_id', 'Pedido no ERP', 'vendas', { readOnly: true }), text('erro', 'Erro', { readOnly: true }),
    ],
    columns: ['data', 'loja_id', 'pedido_externo', 'cliente_nome', 'total', 'situacao'], search: ['pedido_externo', 'cliente_nome'], label: ['pedido_externo'], status: 'situacao', defaultSort: 'data:desc',
    actions: [{ key: 'converter', label: 'Converter em pedido', when: { field: 'situacao', in: ['importado', 'erro'] } }],
  },
  {
    key: 'integ-sync', title: 'Sincronizações Pendentes', singular: 'Sincronização', module: 'integracoes', readOnly: true,
    fields: [
      ref('loja_id', 'Loja', 'integ-lojas'), select('tipo', 'Tipo', sel([['estoque', 'Estoque'], ['preco', 'Preço'], ['pedidos', 'Pedidos']])), text('referencia', 'Referência'),
      int('tentativas', 'Tentativas'), text('erro', 'Erro'), select('situacao', 'Situação', sel([['pendente', 'Pendente'], ['erro', 'Erro'], ['ok', 'Concluída']])),
    ],
    columns: ['loja_id', 'tipo', 'referencia', 'tentativas', 'erro', 'situacao'], search: ['referencia', 'erro'], label: ['referencia'], status: 'situacao',
    actions: [{ key: 'reprocessar', label: 'Reprocessar', when: { field: 'situacao', in: ['erro', 'pendente'] } }],
  },
  {
    key: 'integ-fin', title: 'Financeiras', singular: 'Financeira', module: 'integracoes', simple: true,
    fields: [text('nome', 'Nome', { required: true, span: 2 }), select('canal', 'Canal', CANAIS, { required: true }), ref('conta_id', 'Conta bancária de repasse', 'contas-bancarias'), pct('taxa', 'Taxa (%)'), active()],
    columns: ['nome', 'canal', 'conta_id', 'taxa', 'ativo'], search: ['nome'], label: 'nome',
  },
  {
    key: 'logs-vendas', title: "Log's Vendas Importadas", singular: 'Log', module: 'vendas', readOnly: true,
    fields: [date('data', 'Data'), text('origem', 'Origem'), text('pedido_externo', 'Pedido externo'), text('mensagem', 'Mensagem'), select('situacao', 'Situação', sel([['sucesso', 'Sucesso'], ['erro', 'Erro']]))],
    columns: ['data', 'origem', 'pedido_externo', 'mensagem', 'situacao'], search: ['pedido_externo', 'mensagem'], label: ['pedido_externo'], status: 'situacao', defaultSort: 'data:desc',
  },
];

export const FISCAL: Resource[] = [
  {
    key: 'grupos-tributarios', title: 'Grupos Tributários', singular: 'Grupo Tributário', module: 'fiscal',
    fields: [
      text('nome', 'Nome', { required: true, span: 2, section: 'Identificação' }),
      select('cst_icms', 'CST/CSOSN do ICMS', sel([['00', '00 Tributada integralmente'], ['20', '20 Com redução de BC'], ['40', '40 Isenta'], ['41', '41 Não tributada'], ['60', '60 ICMS cobrado por ST'], ['101', '101 Simples c/ crédito'], ['102', '102 Simples s/ crédito'], ['103', '103 Simples isento'], ['500', '500 ICMS ST (Simples)'], ['900', '900 Outros']]), { required: true, default: '102', section: 'ICMS' }),
      pct('aliq_icms', 'Alíquota ICMS (%)', { default: 0, section: 'ICMS' }), pct('red_bc_icms', 'Redução da base (%)', { default: 0, section: 'ICMS' }),
      select('cst_pis', 'CST do PIS', sel([['01', '01'], ['04', '04'], ['06', '06'], ['07', '07'], ['08', '08'], ['09', '09'], ['49', '49'], ['99', '99']]), { default: '49', section: 'PIS/COFINS' }), pct('aliq_pis', 'Alíquota PIS (%)', { default: 0, max: 100, section: 'PIS/COFINS' }),
      select('cst_cofins', 'CST do COFINS', sel([['01', '01'], ['04', '04'], ['06', '06'], ['07', '07'], ['08', '08'], ['09', '09'], ['49', '49'], ['99', '99']]), { default: '49', section: 'PIS/COFINS' }), pct('aliq_cofins', 'Alíquota COFINS (%)', { default: 0, section: 'PIS/COFINS' }),
      select('cst_ipi', 'CST do IPI', sel([['50', '50'], ['53', '53'], ['99', '99']]), { default: '99', section: 'IPI' }), pct('aliq_ipi', 'Alíquota IPI (%)', { default: 0, section: 'IPI' }), active(),
    ],
    columns: ['nome', 'cst_icms', 'aliq_icms', 'aliq_pis', 'aliq_cofins', 'ativo'], search: ['nome'], label: 'nome', defaultSort: 'nome:asc',
  },
  {
    key: 'operacoes-fiscais', title: 'Operações Fiscais', singular: 'Operação Fiscal', module: 'fiscal',
    fields: [
      text('nome', 'Nome', { required: true, span: 2 }), text('natureza_operacao', 'Natureza da operação (NF-e)', { required: true, span: 2 }),
      select('tipo', 'Tipo', sel([['saida', 'Saída'], ['entrada', 'Entrada']]), { required: true, default: 'saida' }),
      text('cfop_dentro', 'CFOP dentro do estado', { required: true, maxLength: 4 }), text('cfop_fora', 'CFOP fora do estado', { required: true, maxLength: 4 }),
      select('finalidade', 'Finalidade', sel([['1', 'Normal'], ['2', 'Complementar'], ['3', 'Ajuste'], ['4', 'Devolução']]), { default: '1' }),
      bool('movimenta_estoque', 'Movimenta estoque', { default: true }), bool('gera_financeiro', 'Gera financeiro', { default: true }), active(),
    ],
    columns: ['nome', 'tipo', 'cfop_dentro', 'cfop_fora', 'natureza_operacao', 'ativo'], search: ['nome', 'natureza_operacao'], label: 'nome',
  },
  {
    key: 'grupos-tributarios-rt', title: 'Grupos Tributários - RT', singular: 'Grupo Tributário RT', module: 'fiscal',
    fields: [text('nome', 'Nome', { required: true, span: 2 }), text('cst_ibs_cbs', 'CST IBS/CBS', { required: true, maxLength: 3 }), text('class_trib', 'Classificação tributária', { maxLength: 6 }), pct('aliq_ibs', 'Alíquota IBS (%)', { default: 0 }), pct('aliq_cbs', 'Alíquota CBS (%)', { default: 0 }), active()],
    columns: ['nome', 'cst_ibs_cbs', 'aliq_ibs', 'aliq_cbs', 'ativo'], search: ['nome'], label: 'nome',
  },
  {
    key: 'operacoes-fiscais-rt', title: 'Operações Fiscais - RT', singular: 'Operação Fiscal RT', module: 'fiscal',
    fields: [text('nome', 'Nome', { required: true, span: 2 }), text('cclass_trib', 'cClassTrib padrão', { maxLength: 6 }), text('observacao', 'Observação', { span: 4 }), active()],
    columns: ['nome', 'cclass_trib', 'ativo'], search: ['nome'], label: 'nome',
  },
  {
    key: 'config-fiscal', title: 'Configurações NF-e', singular: 'Configuração Fiscal', module: 'fiscal', singleton: true, noCode: true,
    fields: [
      select('ambiente', 'Ambiente', sel([['2', 'Homologação (testes)'], ['1', 'Produção']]), { required: true, default: '2', section: 'Emissão' }),
      ref('empresa_id', 'Empresa emitente', 'empresas', { required: true, section: 'Emissão' }),
      int('serie', 'Série', { required: true, default: 1, min: 1, max: 999, section: 'Emissão' }), int('proximo_numero', 'Próximo número', { required: true, default: 1, min: 1, section: 'Emissão' }),
      ref('operacao_padrao_id', 'Operação fiscal padrão', 'operacoes-fiscais', { section: 'Emissão' }), ref('grupo_tributario_padrao_id', 'Grupo tributário padrão', 'grupos-tributarios', { section: 'Emissão' }),
      text('cert_nome', 'Certificado A1 (arquivo)', { readOnly: true, section: 'Certificado' }), date('cert_validade', 'Validade do certificado', { readOnly: true, section: 'Certificado' }),
      text('cert_titular', 'Titular do certificado', { readOnly: true, section: 'Certificado' }),
      area('info_complementar', 'Informações complementares padrão', { span: 4, section: 'Emissão' }),
    ],
    columns: [], search: [], label: 'ambiente',
  },
  {
    key: 'nfe-emitidas', title: 'NF-e', singular: 'NF-e', module: 'fiscal',
    fields: [
      select('status', 'Status', sel([['rascunho', 'Rascunho'], ['processando', 'Processando'], ['autorizada', 'Autorizada'], ['rejeitada', 'Rejeitada'], ['cancelada', 'Cancelada']]), { readOnly: true, section: 'Documento', filter: true }),
      ref('operacao_id', 'Operação fiscal', 'operacoes-fiscais', { required: true, section: 'Documento' }),
      ref('destinatario_id', 'Destinatário', 'pessoas', { required: true, span: 2, section: 'Documento', filter: true }),
      ref('venda_id', 'Pedido de origem', 'vendas', { section: 'Documento' }),
      items('itens', 'Itens', [
        ref('produto_id', 'Produto', 'produtos', { required: true }), num('quantidade', 'Qtd.', { required: true, min: 0.001, default: 1 }), money('preco_unitario', 'Preço unit.', { required: true }),
        pct('desconto_pct', 'Desc. %', { default: 0 }), ref('grupo_tributario_id', 'Grupo tributário', 'grupos-tributarios'), money('total', 'Total', { readOnly: true }),
      ], { required: true, section: 'Itens', span: 4 }),
      select('modalidade_frete', 'Frete por conta', sel([['9', 'Sem frete'], ['0', 'Emitente'], ['1', 'Destinatário'], ['2', 'Terceiros']]), { default: '9', section: 'Transporte' }), ref('transportadora_id', 'Transportadora', 'pessoas', { section: 'Transporte' }),
      money('frete', 'Frete', { default: 0, section: 'Transporte' }), pct('desconto_pct', 'Desconto geral (%)', { default: 0, section: 'Totais' }),
      select('forma_pagamento', 'Pagamento (meio)', sel([['01', 'Dinheiro'], ['03', 'Cartão de crédito'], ['04', 'Cartão de débito'], ['15', 'Boleto'], ['17', 'PIX'], ['90', 'Sem pagamento'], ['99', 'Outros']]), { default: '90', section: 'Totais' }),
      money('total_produtos', 'Total de produtos', { readOnly: true, section: 'Totais' }), money('total_icms', 'ICMS', { readOnly: true, section: 'Totais' }), money('total', 'Total da NF-e', { readOnly: true, section: 'Totais' }),
      area('info_complementar', 'Informações complementares', { span: 4, section: 'Totais' }),
      int('numero', 'Número', { readOnly: true, hidden: true }), int('serie', 'Série', { readOnly: true, hidden: true }), text('chave', 'Chave de acesso', { readOnly: true, hidden: true }), text('protocolo', 'Protocolo', { readOnly: true, hidden: true }),
      date('data_emissao', 'Emissão', { readOnly: true, hidden: true }), text('motivo', 'Retorno SEFAZ', { readOnly: true, hidden: true }),
    ],
    columns: ['numero', 'serie', 'data_emissao', 'destinatario_id', 'total', 'status', 'chave'], search: ['chave', 'protocolo'], label: ['numero'], status: 'status', defaultSort: 'code:desc',
    actions: [
      { key: 'emitir', label: 'Emitir NF-e', confirm: 'Transmitir esta NF-e à SEFAZ? (no ambiente configurado)', when: { field: 'status', in: ['rascunho', 'rejeitada'] } },
      { key: 'cancelar', label: 'Cancelar NF-e', danger: true, when: { field: 'status', in: ['autorizada'] }, inputs: [text('justificativa', 'Justificativa (mín. 15 caracteres)', { required: true, maxLength: 255 })] },
    ],
  },
  { key: 'nfe-logs', title: 'Logs NF-e', singular: 'Log NF-e', module: 'fiscal', readOnly: true,
    fields: [ref('nfe_id', 'NF-e', 'nfe-emitidas'), text('etapa', 'Etapa'), text('mensagem', 'Mensagem'), text('codigo', 'Código SEFAZ')], columns: ['nfe_id', 'etapa', 'codigo', 'mensagem'], search: ['mensagem', 'codigo'], label: ['etapa'] },
  { key: 'nfe-eventos', title: 'Eventos NF-e', singular: 'Evento NF-e', module: 'fiscal', readOnly: true,
    fields: [ref('nfe_id', 'NF-e', 'nfe-emitidas'), text('tipo', 'Evento'), text('protocolo', 'Protocolo'), text('justificativa', 'Justificativa'), text('status', 'Situação')], columns: ['nfe_id', 'tipo', 'protocolo', 'status'], search: ['justificativa'], label: ['tipo'] },
  { key: 'nfe-inutilizadas', title: 'NF-e Inutilizadas', singular: 'Inutilização', module: 'fiscal',
    fields: [int('serie', 'Série', { required: true, min: 1 }), int('numero_inicial', 'Número inicial', { required: true, min: 1 }), int('numero_final', 'Número final', { required: true, min: 1 }), text('justificativa', 'Justificativa (mín. 15 caracteres)', { required: true, span: 4 }), select('status', 'Situação', sel([['pendente', 'Pendente'], ['homologada', 'Homologada'], ['rejeitada', 'Rejeitada']]), { readOnly: true }), text('protocolo', 'Protocolo', { readOnly: true })],
    columns: ['serie', 'numero_inicial', 'numero_final', 'status', 'protocolo'], search: ['justificativa'], label: ['numero_inicial'], status: 'status' },
];

void [cep, cnpj, opts, phone];
