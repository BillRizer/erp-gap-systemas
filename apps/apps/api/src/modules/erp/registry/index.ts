import type { MenuGroup, ModuleDef, Resource } from '../erp.types';
import { CADASTROS } from './cadastros';
import { ESTOQUE } from './estoque';
import { VENDAS } from './vendas';
import { FINANCEIRO } from './financeiro';
import { COMPRAS } from './compras';
import { CONFIG, CONTRATOS, EXPEDICAO, FISCAL, FROTA, INTEGRACOES, RH } from './outros';

export const MODULES: ModuleDef[] = [
  { slug: 'cadastros', name: 'Cadastros', description: 'Pessoas, produtos, contas, planos, formas de pagamento', icon: 'edit' },
  { slug: 'estoque', name: 'Estoque', description: 'Movimentações, depósitos, reservas, tabelas de preços', icon: 'boxes' },
  { slug: 'vendas', name: 'Vendas', description: 'Orçamentos, pedidos, PDV, devoluções, consignado', icon: 'cart' },
  { slug: 'financeiro', name: 'Financeiro', description: 'Lançamentos, transferências, cheques, boletos, conciliação', icon: 'dollar' },
  { slug: 'compras', name: 'Compras', description: 'Cotações, ordens de compra, notas de entrada', icon: 'cart' },
  { slug: 'servicos', name: 'Prestação de Serviços', description: 'Ordens de serviço, checklists, classificações', icon: 'tools' },
  { slug: 'fiscal', name: 'Fiscal', description: 'NF-e, operações fiscais, grupos tributários', icon: 'doc' },
  { slug: 'contratos', name: 'Contratos', description: 'Contratos recorrentes e faturamento', icon: 'pen' },
  { slug: 'expedicao', name: 'Expedição', description: 'Ordens de expedição', icon: 'home' },
  { slug: 'integracoes', name: 'Central de Integrações', description: 'Shopee e TikTok Shop', icon: 'share' },
  { slug: 'rh', name: 'RH', description: 'Colaboradores, departamentos, expedientes', icon: 'users' },
  { slug: 'frota', name: 'Frota de Veículos', description: 'Veículos', icon: 'car' },
  { slug: 'relatorios', name: 'Relatórios', description: 'Relatórios gerenciais e exportações', icon: 'chart' },
  { slug: 'configuracoes', name: 'Configurações do ERP', description: 'Parâmetros, logs e backup da empresa', icon: 'gear' },
];

const ALL: Resource[] = [...CADASTROS, ...ESTOQUE, ...VENDAS, ...FINANCEIRO, ...COMPRAS, ...CONFIG, ...RH, ...FROTA, ...CONTRATOS, ...EXPEDICAO, ...INTEGRACOES, ...FISCAL];
export const RESOURCES: Record<string, Resource> = Object.fromEntries(ALL.map((r) => [r.key, r]));

const g = (id: string, label: string, icon: string, items: MenuGroup['items']): MenuGroup => ({ id, label, icon, module: id, items });
export const MENU: MenuGroup[] = [
  g('financeiro', 'Financeiro', 'dollar', [
    { label: 'Lançamentos', resource: 'lancamentos' }, { label: 'Contas a Pagar', resource: 'lancamentos', query: 'f.tipo=despesa&f.situacao=pendente' },
    { label: 'Contas a Receber', resource: 'lancamentos', query: 'f.tipo=receita&f.situacao=pendente' },
    { label: 'Transferências Bancárias', resource: 'transferencias' }, { label: 'Controle de Cheque', resource: 'cheques' }, { label: 'Boletos', resource: 'boletos' },
    { label: 'Boletos Remessas', resource: 'boletos-remessas' }, { label: 'Pagamentos Remessas', resource: 'pag-remessas' }, { label: 'Importar OFX', href: '/app/importar-ofx' }, { label: 'Extrato Importado', resource: 'extrato-itens' },
    { label: 'Pedidos a Faturar', resource: 'vendas', query: 'f.status=aberto' },
  ]),
  g('vendas', 'Vendas', 'cart', [
    { label: 'Pedidos e Orçamentos', resource: 'vendas' }, { label: 'Novo Orçamento', href: '/app/erp/vendas/new?tipo_doc=orcamento' }, { label: 'Novo Pedido', href: '/app/erp/vendas/new?tipo_doc=pedido' },
    { label: 'Agrupamento de Pedidos', resource: 'agrupamentos' }, { label: 'PDV', href: '/app/pdv' }, { label: 'Caixas do PDV', resource: 'pdv-caixas' }, { label: 'Vendas do PDV', resource: 'pdv-vendas' },
    { label: 'Consignado', resource: 'consignados' }, { label: 'Devoluções', resource: 'devolucoes' }, { label: 'Vales de Crédito', resource: 'vales' },
    { label: 'Configurar Promoções', resource: 'promocoes' }, { label: "Log's Vendas Importadas", resource: 'logs-vendas' }, { label: 'Painel Vendas', href: '/app/painel/vendas' },
  ]),
  g('integracoes', 'Central de Integrações', 'share', [
    { label: 'Minhas Lojas', resource: 'integ-lojas' }, { label: 'Meus Produtos', resource: 'integ-produtos' }, { label: 'Meus Pedidos', resource: 'integ-pedidos' },
    { label: 'Sincronizações Pendentes', resource: 'integ-sync' }, { label: 'Financeiras', resource: 'integ-fin' },
  ]),
  g('compras', 'Compras', 'cart', [
    { label: 'Notas contra CNPJ', resource: 'notas-cnpj' }, { label: 'Cotações', resource: 'cotacoes' }, { label: 'Ordens de Compra', resource: 'ordens-compra' }, { label: 'Notas de Entrada', resource: 'notas-entrada' },
  ]),
  g('servicos', 'Prestação de Serviços', 'tools', [
    { label: 'Ordens de Serviço', resource: 'ordens-servico' }, { label: 'OS Avulsas', resource: 'os-avulsas' }, { label: 'Classificações', resource: 'os-classificacoes' },
    { label: "Log's Ordem de Serviço", resource: 'os-logs' }, { label: 'Checklists', resource: 'checklists' },
  ]),
  g('cadastros', 'Cadastros', 'edit', [
    { label: 'Pessoas', resource: 'pessoas' }, { label: 'Contatos', resource: 'contatos' }, { label: 'Produtos', resource: 'produtos' }, { label: 'CashBack por Produto', resource: 'cashback' },
    { label: 'Agendamentos', resource: 'agendamentos' }, { label: 'Empresas', resource: 'empresas' }, { label: 'Equipamentos', resource: 'equipamentos' },
    { label: 'Contas Bancárias', resource: 'contas-bancarias' }, { label: 'Planos de Contas', resource: 'planos-contas' }, { label: 'Centros de Custos', resource: 'centros-custos' },
    { label: 'Formas de Pagamento', resource: 'formas-pagamento' }, { label: 'Grupos de DRE', resource: 'grupos-dre' }, { label: 'Status de Venda', resource: 'status-venda' },
    { label: 'Atributos', resource: 'atributos' }, { label: 'Datas Especiais', resource: 'datas-especiais' },
  ]),
  g('estoque', 'Estoque', 'boxes', [
    { label: 'Movimentações', resource: 'movimentacoes' }, { label: 'Entre Depósitos', resource: 'entre-depositos' }, { label: 'Reservas de Estoque', resource: 'reservas' },
    { label: 'Status do Produto', resource: 'status-produto' }, { label: 'Depósitos', resource: 'depositos' }, { label: 'Tabelas de Preços', resource: 'tabelas-precos' },
    { label: 'Catálogos de Produtos', resource: 'catalogos-produtos' }, { label: 'Categorias de Produtos', resource: 'categorias-produtos' },
    { label: 'Categorias de Movimentações', resource: 'categorias-movimentacoes' }, { label: 'Marcas', resource: 'marcas' }, { label: 'Tamanhos', resource: 'tamanhos' },
    { label: 'Unidades de Medida', resource: 'unidades-medida' }, { label: 'Etiquetas', href: '/app/etiquetas' },
  ]),
  g('expedicao', 'Expedição', 'home', [{ label: 'Ordens de Expedição', resource: 'ordens-exp' }]),
  g('frota', 'Frota de Veículos', 'car', [{ label: 'Veículos', resource: 'veiculos' }]),
  g('contratos', 'Contratos', 'pen', [{ label: 'Contratos', resource: 'contratos' }, { label: 'Tipos de Contratos', resource: 'tipos-contratos' }]),
  g('rh', 'RH', 'users', [
    { label: 'Colaboradores', resource: 'colaboradores' }, { label: 'Departamentos', resource: 'departamentos' }, { label: 'Expedientes', resource: 'expedientes' },
    { label: 'Tipo Colaboradores', resource: 'tipo-colab' }, { label: 'Categoria Colaboradores', resource: 'cat-colab' }, { label: 'Profissões', resource: 'profissoes' },
  ]),
  g('fiscal', 'Fiscal', 'doc', [
    { label: 'NF-e Emitidas', resource: 'nfe-emitidas' }, { label: 'Nova NF-e Avulsa', href: '/app/erp/nfe-emitidas/new' }, { label: 'NF-e Inutilizadas', resource: 'nfe-inutilizadas' },
    { label: 'Eventos NF-e', resource: 'nfe-eventos' }, { label: 'Logs NF-e', resource: 'nfe-logs' }, { label: 'Operações Fiscais', resource: 'operacoes-fiscais' }, { label: 'Grupos Tributários', resource: 'grupos-tributarios' },
    { label: 'Operações Fiscais - RT', resource: 'operacoes-fiscais-rt' }, { label: 'Grupos Tributários - RT', resource: 'grupos-tributarios-rt' }, { label: 'Configurações NF-e', href: '/app/erp/config-fiscal' } , { label: 'Certificado Digital A1', href: '/app/fiscal-certificado' },
  ]),
  g('relatorios', 'Relatórios', 'chart', [{ label: 'Central de Relatórios', href: '/app/relatorios' }]),
  g('configuracoes', 'Configurações', 'gear', [
    { label: 'Configurações do ERP', href: '/app/erp/config-erp' }, { label: 'Logs de Usuários', resource: 'logs-usuarios' }, { label: 'Backup', href: '/app/backup' },
  ]),
];

export const permissionKeysFor = (module: string) => [`${module}.read`, `${module}.write`];
