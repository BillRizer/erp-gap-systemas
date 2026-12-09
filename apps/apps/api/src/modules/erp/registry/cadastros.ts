import type { Resource } from '../erp.types';
import { active, area, bool, cep, cnpj, color, cpfcnpj, date, email, int, items, money, multi, num, opts, pct, phone, ref, select, simple, text, UF } from './dsl';

const ENDERECO = 'Endereço';
export const endereco = () => [
  cep('cep', 'CEP', { section: ENDERECO }),
  text('logradouro', 'Logradouro', { section: ENDERECO, span: 2 }),
  text('numero', 'Número', { section: ENDERECO, maxLength: 20 }),
  text('complemento', 'Complemento', { section: ENDERECO }),
  text('bairro', 'Bairro', { section: ENDERECO }),
  text('cidade', 'Cidade', { section: ENDERECO }),
  select('uf', 'UF', UF, { section: ENDERECO }),
  text('codigo_ibge', 'Código IBGE', { section: ENDERECO, maxLength: 7 }),
];

const pessoas: Resource = {
  key: 'pessoas', title: 'Pessoas', singular: 'Pessoa', module: 'cadastros',
  fields: [
    select('tipo_pessoa', 'Tipo', [{ value: 'F', label: 'Pessoa Física' }, { value: 'J', label: 'Pessoa Jurídica' }, { value: 'E', label: 'Estrangeiro' }], { required: true, default: 'J', section: 'Dados principais', filter: true }),
    text('nome', 'Nome / Nome Fantasia', { required: true, span: 2, section: 'Dados principais' }),
    text('razao_social', 'Razão Social', { span: 2, section: 'Dados principais' }),
    cpfcnpj('documento', 'CPF / CNPJ', { unique: true, section: 'Dados principais', filter: true }),
    text('ie', 'Inscrição Estadual', { maxLength: 20, section: 'Dados principais' }),
    select('ie_indicador', 'Indicador de IE', [{ value: '1', label: 'Contribuinte ICMS' }, { value: '2', label: 'Contribuinte isento' }, { value: '9', label: 'Não contribuinte' }], { default: '9', section: 'Dados principais' }),
    text('im', 'Inscrição Municipal', { maxLength: 20, section: 'Dados principais' }),
    multi('rotulos', 'Rótulos', opts(['cliente', 'Cliente'], ['fornecedor', 'Fornecedor'], ['transportadora', 'Transportadora'], ['vendedor', 'Vendedor'], ['colaborador', 'Colaborador']), { section: 'Dados principais', filter: true }),
    email('email', 'E-mail', { section: 'Contato' }),
    phone('telefone', 'Telefone', { section: 'Contato' }),
    phone('celular', 'Celular', { section: 'Contato' }),
    text('site', 'Site', { section: 'Contato' }),
    ...endereco(),
    money('limite_credito', 'Limite de crédito', { section: 'Comercial' }),
    ref('vendedor_id', 'Vendedor padrão', 'pessoas', { section: 'Comercial' }),
    ref('tabela_preco_id', 'Tabela de preços', 'tabelas-precos', { section: 'Comercial' }),
    ref('forma_pagamento_id', 'Forma de pagamento padrão', 'formas-pagamento', { section: 'Comercial' }),
    date('data_nascimento', 'Nascimento / Fundação', { section: 'Comercial' }),
    area('observacoes', 'Observações', { span: 4, section: 'Observações' }),
    active(),
  ],
  columns: ['nome', 'razao_social', 'documento', 'cidade', 'telefone', 'rotulos'],
  search: ['nome', 'razao_social', 'documento', 'email', 'telefone', 'celular'],
  label: 'nome', defaultSort: 'nome:asc',
};

const contatos: Resource = {
  key: 'contatos', title: 'Contatos', singular: 'Contato', module: 'cadastros',
  fields: [
    ref('pessoa_id', 'Pessoa', 'pessoas', { required: true }),
    text('nome', 'Nome', { required: true }), text('cargo', 'Cargo'),
    email('email', 'E-mail'), phone('telefone', 'Telefone'), phone('celular', 'Celular'),
    date('data_nascimento', 'Nascimento'), area('observacoes', 'Observações', { span: 4 }), active(),
  ],
  columns: ['nome', 'pessoa_id', 'cargo', 'email', 'telefone'], search: ['nome', 'email', 'cargo'], label: 'nome', defaultSort: 'nome:asc',
};

const produtos: Resource = {
  key: 'produtos', title: 'Produtos', singular: 'Produto', module: 'cadastros',
  fields: [
    select('tipo', 'Tipo', [{ value: 'produto', label: 'Produto' }, { value: 'servico', label: 'Serviço' }, { value: 'kit', label: 'Kit' }], { required: true, default: 'produto', section: 'Dados principais', filter: true }),
    text('nome', 'Nome do produto', { required: true, span: 2, section: 'Dados principais' }),
    text('sku', 'SKU', { unique: true, section: 'Dados principais', maxLength: 60 }),
    text('gtin', 'Código de barras (GTIN/EAN)', { section: 'Dados principais', maxLength: 14 }),
    ref('marca_id', 'Marca', 'marcas', { section: 'Dados principais', filter: true }),
    ref('categoria_id', 'Categoria', 'categorias-produtos', { section: 'Dados principais', filter: true }),
    ref('unidade_id', 'Unidade de medida', 'unidades-medida', { required: true, section: 'Dados principais' }),
    ref('status_id', 'Status do produto', 'status-produto', { section: 'Dados principais' }),
    area('descricao', 'Descrição', { span: 4, section: 'Dados principais' }),
    money('preco_custo', 'Preço de custo', { section: 'Preços' }),
    pct('markup', 'Markup (%)', { section: 'Preços', max: 10000 }),
    money('preco_venda', 'Preço de venda', { required: true, section: 'Preços' }),
    bool('controla_estoque', 'Controla estoque', { default: true, section: 'Estoque' }),
    num('estoque_minimo', 'Estoque mínimo', { section: 'Estoque', min: 0 }),
    num('estoque_maximo', 'Estoque máximo', { section: 'Estoque', min: 0 }),
    num('peso_kg', 'Peso (kg)', { section: 'Dimensões', min: 0 }),
    num('altura_cm', 'Altura (cm)', { section: 'Dimensões', min: 0 }),
    num('largura_cm', 'Largura (cm)', { section: 'Dimensões', min: 0 }),
    num('comprimento_cm', 'Comprimento (cm)', { section: 'Dimensões', min: 0 }),
    text('ncm', 'NCM', { section: 'Fiscal', maxLength: 8 }),
    text('cest', 'CEST', { section: 'Fiscal', maxLength: 7 }),
    select('origem', 'Origem da mercadoria', [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: String(n), label: `${n}` })), { default: '0', section: 'Fiscal' }),
    ref('grupo_tributario_id', 'Grupo tributário', 'grupos-tributarios', { section: 'Fiscal' }),
    items('kit_itens', 'Itens do kit', [ref('produto_id', 'Produto', 'produtos', { required: true }), num('quantidade', 'Quantidade', { required: true, min: 0.001 })], { section: 'Kit', span: 4 }),
    active(),
  ],
  columns: ['nome', 'sku', 'marca_id', 'preco_custo', 'preco_venda', 'ativo'],
  search: ['nome', 'sku', 'gtin'], label: ['sku', 'nome'], defaultSort: 'nome:asc',
};

const empresas: Resource = {
  key: 'empresas', title: 'Empresas', singular: 'Empresa', module: 'cadastros',
  fields: [
    text('razao_social', 'Razão Social', { required: true, span: 2, section: 'Dados principais' }),
    text('nome', 'Nome Fantasia', { required: true, span: 2, section: 'Dados principais' }),
    cnpj('cnpj', 'CNPJ', { required: true, unique: true, section: 'Dados principais' }),
    text('ie', 'Inscrição Estadual', { section: 'Dados principais' }),
    text('im', 'Inscrição Municipal', { section: 'Dados principais' }),
    select('regime_tributario', 'Regime tributário', [{ value: '1', label: 'Simples Nacional' }, { value: '2', label: 'Simples Nacional - excesso de sublimite' }, { value: '3', label: 'Regime Normal (Lucro Presumido/Real)' }], { required: true, default: '1', section: 'Dados principais' }),
    text('cnae', 'CNAE', { section: 'Dados principais' }),
    email('email', 'E-mail', { section: 'Contato' }), phone('telefone', 'Telefone', { section: 'Contato' }),
    ...endereco(), active(),
  ],
  columns: ['nome', 'razao_social', 'cnpj', 'regime_tributario', 'ativo'], search: ['nome', 'razao_social', 'cnpj'], label: 'nome', defaultSort: 'nome:asc',
};

const contasBancarias: Resource = {
  key: 'contas-bancarias', title: 'Contas Bancárias', singular: 'Conta Bancária', module: 'cadastros', simple: true,
  fields: [
    text('nome', 'Descrição', { required: true, span: 2 }),
    select('tipo', 'Tipo', [{ value: 'banco', label: 'Conta bancária' }, { value: 'caixa', label: 'Caixa' }, { value: 'cartao', label: 'Cartão / Operadora' }], { required: true, default: 'banco' }),
    text('banco', 'Banco (código)', { maxLength: 5 }), text('agencia', 'Agência', { maxLength: 10 }), text('conta', 'Conta', { maxLength: 20 }),
    money('saldo_inicial', 'Saldo inicial'), date('data_saldo_inicial', 'Data do saldo inicial'),
    ref('empresa_id', 'Empresa', 'empresas'), active(),
  ],
  columns: ['nome', 'tipo', 'banco', 'agencia', 'conta', 'saldo_inicial'], search: ['nome', 'banco', 'conta'], label: 'nome', defaultSort: 'nome:asc',
};

const planos: Resource = {
  key: 'planos-contas', title: 'Planos de Contas', singular: 'Plano de Contas', module: 'cadastros', simple: true,
  fields: [
    text('codigo', 'Código (ex.: 1.01.001)', { required: true, unique: true, maxLength: 30 }),
    text('nome', 'Nome', { required: true, span: 2 }),
    select('natureza', 'Natureza', [{ value: 'receita', label: 'Receita' }, { value: 'despesa', label: 'Despesa' }], { required: true }),
    ref('grupo_dre_id', 'Grupo de DRE', 'grupos-dre'), active(),
  ],
  columns: ['codigo', 'nome', 'natureza', 'grupo_dre_id', 'ativo'], search: ['codigo', 'nome'], label: ['codigo', 'nome'], defaultSort: 'codigo:asc',
};

const formasPagamento: Resource = {
  key: 'formas-pagamento', title: 'Formas de Pagamento', singular: 'Forma de Pagamento', module: 'cadastros', simple: true,
  fields: [
    text('nome', 'Nome', { required: true, span: 2 }),
    select('meio', 'Meio (NF-e)', [['01', 'Dinheiro'], ['02', 'Cheque'], ['03', 'Cartão de Crédito'], ['04', 'Cartão de Débito'], ['05', 'Crédito Loja'], ['10', 'Vale Alimentação'], ['15', 'Boleto Bancário'], ['17', 'PIX'], ['99', 'Outros']].map(([value, label]) => ({ value, label })), { required: true, default: '01' }),
    int('parcelas', 'Nº de parcelas', { required: true, default: 1, min: 1, max: 60 }),
    int('intervalo_dias', 'Intervalo entre parcelas (dias)', { default: 30, min: 0 }),
    int('prazo_primeira', 'Prazo da 1ª parcela (dias)', { default: 0, min: 0 }),
    pct('taxa', 'Taxa da operadora (%)'),
    ref('conta_id', 'Conta bancária de destino', 'contas-bancarias'),
    bool('baixa_automatica', 'Quitar automaticamente (à vista)', { default: false }),
    active(),
  ],
  columns: ['nome', 'meio', 'parcelas', 'intervalo_dias', 'taxa', 'ativo'], search: ['nome'], label: 'nome', defaultSort: 'nome:asc',
};

const cashback: Resource = {
  key: 'cashback', title: 'CashBack por Produto', singular: 'CashBack', module: 'cadastros', simple: true,
  fields: [ref('produto_id', 'Produto', 'produtos', { required: true }), pct('percentual', 'Percentual', { required: true }), date('inicio', 'Início'), date('fim', 'Fim'), active()],
  columns: ['produto_id', 'percentual', 'inicio', 'fim', 'ativo'], search: [], label: 'produto_id', noCode: true,
};

const agendamentos: Resource = {
  key: 'agendamentos', title: 'Agendamentos', singular: 'Agendamento', module: 'cadastros',
  fields: [
    ref('pessoa_id', 'Cliente', 'pessoas', { required: true }), text('servico', 'Serviço', { required: true }),
    date('data', 'Data', { required: true, filter: true }), text('hora', 'Hora (HH:MM)', { required: true, maxLength: 5 }),
    int('duracao_min', 'Duração (min)', { default: 60, min: 5 }),
    ref('responsavel_id', 'Responsável', 'pessoas'),
    select('status', 'Situação', [['agendado', 'Agendado'], ['confirmado', 'Confirmado'], ['realizado', 'Realizado'], ['cancelado', 'Cancelado']].map(([value, label]) => ({ value, label })), { default: 'agendado', filter: true }),
    area('observacoes', 'Observações', { span: 4 }),
  ],
  columns: ['data', 'hora', 'pessoa_id', 'servico', 'responsavel_id', 'status'], search: ['servico'], label: ['data', 'servico'], defaultSort: 'data:desc', status: 'status',
};

const equipamentos = simple('equipamentos', 'Equipamentos', 'Equipamento', 'cadastros', [text('numero_serie', 'Nº de série'), ref('pessoa_id', 'Cliente', 'pessoas'), text('modelo', 'Modelo'), date('garantia_ate', 'Garantia até')]);

export const CADASTROS: Resource[] = [
  pessoas, contatos, produtos, empresas, contasBancarias, planos, formasPagamento, cashback, agendamentos, equipamentos,
  simple('centros-custos', 'Centros de Custos', 'Centro de Custos', 'cadastros', [text('codigo', 'Código', { maxLength: 30 })]),
  simple('grupos-dre', 'Grupos de DRE', 'Grupo de DRE', 'cadastros', [int('ordem', 'Ordem', { default: 0 }), select('sinal', 'Efeito no resultado', [{ value: '+', label: 'Soma (+)' }, { value: '-', label: 'Subtrai (-)' }], { default: '+' })]),
  simple('status-venda', 'Status de Venda', 'Status de Venda', 'cadastros', [color('cor', 'Cor'), select('tipo', 'Fase', [['orcamento', 'Orçamento'], ['pedido', 'Pedido'], ['faturado', 'Faturado'], ['cancelado', 'Cancelado']].map(([value, label]) => ({ value, label })), { required: true })]),
  simple('datas-especiais', 'Datas Especiais', 'Data Especial', 'cadastros', [date('data', 'Data', { required: true }), bool('recorrente', 'Repete todo ano', { default: true })]),
  simple('atributos', 'Atributos', 'Atributo', 'cadastros', [select('aplica_em', 'Aplica em', [['venda', 'Vendas'], ['pessoa', 'Pessoas'], ['produto', 'Produtos']].map(([value, label]) => ({ value, label })), { required: true }), select('tipo_valor', 'Tipo do valor', [['texto', 'Texto'], ['numero', 'Número'], ['data', 'Data']].map(([value, label]) => ({ value, label })), { default: 'texto' })]),
];
void area; void items; void multi; void money; void pct;
