/** Catálogo de relatórios (metadados). A consulta SQL de cada um vive no worker. */
export interface ReportParam { key: 'from' | 'to' | 'deposito_id'; label: string }
export interface ReportDef { key: string; title: string; category: string; description: string; params: ReportParam[] }

const P = (...k: ReportParam['key'][]): ReportParam[] => k.map((key) => ({ key, label: key === 'from' ? 'De' : key === 'to' ? 'Até' : 'Depósito' }));

export const REPORTS: ReportDef[] = [
  { key: 'fin-fluxo-caixa', category: 'Financeiro', title: 'Fluxo de caixa', description: 'Receitas e despesas (previstas e realizadas) por dia', params: P('from', 'to') },
  { key: 'fin-receber', category: 'Financeiro', title: 'Contas a receber em aberto', description: 'Receitas pendentes por vencimento', params: P('from', 'to') },
  { key: 'fin-pagar', category: 'Financeiro', title: 'Contas a pagar em aberto', description: 'Despesas pendentes por vencimento', params: P('from', 'to') },
  { key: 'fin-dre', category: 'Financeiro', title: 'DRE gerencial (regime de caixa)', description: 'Resultado por grupo de DRE / plano de contas', params: P('from', 'to') },
  { key: 'ven-periodo', category: 'Vendas', title: 'Vendas faturadas no período', description: 'Pedidos faturados', params: P('from', 'to') },
  { key: 'ven-vendedor', category: 'Vendas', title: 'Vendas por vendedor', description: 'Total faturado por vendedor', params: P('from', 'to') },
  { key: 'ven-produto', category: 'Vendas', title: 'Ranking de produtos vendidos', description: 'Quantidade e valor por produto', params: P('from', 'to') },
  { key: 'ven-cliente', category: 'Vendas', title: 'Vendas por cliente', description: 'Total faturado por cliente', params: P('from', 'to') },
  { key: 'com-periodo', category: 'Compras', title: 'Notas de entrada no período', description: 'Notas lançadas', params: P('from', 'to') },
  { key: 'com-fornecedor', category: 'Compras', title: 'Compras por fornecedor', description: 'Total comprado por fornecedor', params: P('from', 'to') },
  { key: 'crm-aniversariantes', category: 'CRM', title: 'Aniversariantes do mês', description: 'Pessoas e contatos com aniversário no mês de "De"', params: P('from') },
  { key: 'crm-inativos', category: 'CRM', title: 'Clientes sem compra no período', description: 'Clientes ativos sem pedido faturado no intervalo', params: P('from', 'to') },
  { key: 'est-posicao', category: 'Estoque', title: 'Posição de estoque', description: 'Saldo, reservado e valor por produto', params: P('deposito_id') },
  { key: 'est-minimo', category: 'Estoque', title: 'Produtos abaixo do estoque mínimo', description: 'Saldo menor que o mínimo cadastrado', params: [] },
  { key: 'est-abc', category: 'Estoque', title: 'Curva ABC de produtos', description: 'Classificação A/B/C por faturamento', params: P('from', 'to') },
  { key: 'est-movimentacoes', category: 'Estoque', title: 'Movimentações no período', description: 'Entradas e saídas', params: P('from', 'to') },
  { key: 'fis-nfe', category: 'Fiscal', title: 'NF-e emitidas no período', description: 'NF-e por status', params: P('from', 'to') },
  { key: 'ser-os', category: 'Serviços', title: 'Ordens de serviço no período', description: 'OS por status e técnico', params: P('from', 'to') },
  { key: 'age-agenda', category: 'Agendamentos', title: 'Agenda do período', description: 'Agendamentos por data', params: P('from', 'to') },
  { key: 'rh-colaboradores', category: 'RH', title: 'Colaboradores ativos', description: 'Quadro atual', params: [] },
  { key: 'con-ativos', category: 'Contratos', title: 'Contratos ativos e receita recorrente', description: 'Valor mensal equivalente', params: [] },
  { key: 'fro-vencimentos', category: 'Frota de Veículos', title: 'Vencimentos da frota', description: 'Licenciamento e seguro', params: [] },
];
