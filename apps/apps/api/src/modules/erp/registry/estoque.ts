import type { Resource } from '../erp.types';
import { active, area, date, int, items, money, num, ref, select, simple, text, bool } from './dsl';

const TIPO_MOV = [{ value: 'entrada', label: 'Entrada' }, { value: 'saida', label: 'Saída' }];

export const ESTOQUE: Resource[] = [
  simple('marcas', 'Marcas', 'Marca', 'estoque'),
  simple('categorias-produtos', 'Categorias de Produtos', 'Categoria de Produto', 'estoque', [ref('pai_id', 'Categoria pai', 'categorias-produtos')]),
  simple('tamanhos', 'Tamanhos', 'Tamanho', 'estoque'),
  simple('unidades-medida', 'Unidades de Medida', 'Unidade de Medida', 'estoque', [text('sigla', 'Sigla', { required: true, maxLength: 6 })], { label: ['sigla'] }),
  simple('status-produto', 'Status do Produto', 'Status do Produto', 'estoque', [color2()]),
  simple('depositos', 'Depósitos', 'Depósito', 'estoque', [ref('empresa_id', 'Empresa', 'empresas'), bool('padrao', 'Depósito padrão', { default: false })]),
  simple('categorias-movimentacoes', 'Categorias de Movimentações', 'Categoria de Movimentação', 'estoque', [select('tipo', 'Tipo', TIPO_MOV, { required: true })]),
  {
    key: 'tabelas-precos', title: 'Tabelas de Preços', singular: 'Tabela de Preços', module: 'estoque',
    fields: [
      text('nome', 'Nome', { required: true, span: 2 }),
      select('tipo_ajuste', 'Ajuste geral sobre o preço de venda', [{ value: 'nenhum', label: 'Nenhum (usa preços da lista)' }, { value: 'desconto', label: 'Desconto %' }, { value: 'acrescimo', label: 'Acréscimo %' }], { default: 'nenhum' }),
      num('percentual', 'Percentual do ajuste', { min: 0, max: 100 }),
      items('precos', 'Preços específicos', [ref('produto_id', 'Produto', 'produtos', { required: true }), money('preco', 'Preço', { required: true })], { span: 4 }),
      active(),
    ],
    columns: ['nome', 'tipo_ajuste', 'percentual', 'ativo'], search: ['nome'], label: 'nome', defaultSort: 'nome:asc',
  },
  {
    key: 'catalogos-produtos', title: 'Catálogos de Produtos', singular: 'Catálogo', module: 'estoque',
    fields: [text('nome', 'Nome', { required: true, span: 2 }), area('descricao', 'Descrição', { span: 4 }), items('produtos', 'Produtos', [ref('produto_id', 'Produto', 'produtos', { required: true })], { span: 4 }), active()],
    columns: ['nome', 'ativo'], search: ['nome'], label: 'nome', defaultSort: 'nome:asc',
  },
  {
    key: 'movimentacoes', title: 'Movimentações de Estoque', singular: 'Movimentação', module: 'estoque',
    fields: [
      select('tipo', 'Tipo', TIPO_MOV, { required: true, filter: true }),
      ref('produto_id', 'Produto', 'produtos', { required: true, span: 2, filter: true }),
      ref('deposito_id', 'Depósito', 'depositos', { required: true, filter: true }),
      num('quantidade', 'Quantidade', { required: true, min: 0.001 }),
      money('custo_unitario', 'Custo unitário'),
      date('data', 'Data', { required: true, filter: true }),
      ref('categoria_id', 'Categoria', 'categorias-movimentacoes'),
      select('origem', 'Origem', [['manual', 'Manual'], ['venda', 'Venda'], ['compra', 'Compra'], ['transferencia', 'Transferência'], ['devolucao', 'Devolução'], ['os', 'Ordem de Serviço']].map(([value, label]) => ({ value, label })), { default: 'manual', readOnly: true }),
      text('documento', 'Documento / Referência', { maxLength: 60 }),
      area('observacoes', 'Observações', { span: 4 }),
      num('qtd_assinada', 'Quantidade (+/-)', { readOnly: true, min: -1e12 }),
    ],
    columns: ['data', 'tipo', 'produto_id', 'deposito_id', 'quantidade', 'origem', 'documento'],
    search: ['documento', 'observacoes'], label: ['data', 'tipo'], defaultSort: 'data:desc',
  },
  {
    key: 'entre-depositos', title: 'Transferências entre Depósitos', singular: 'Transferência entre Depósitos', module: 'estoque',
    fields: [
      ref('produto_id', 'Produto', 'produtos', { required: true, span: 2 }),
      ref('origem_id', 'Depósito de origem', 'depositos', { required: true }),
      ref('destino_id', 'Depósito de destino', 'depositos', { required: true }),
      num('quantidade', 'Quantidade', { required: true, min: 0.001 }),
      date('data', 'Data', { required: true }),
      area('observacoes', 'Observações', { span: 4 }),
    ],
    columns: ['data', 'produto_id', 'origem_id', 'destino_id', 'quantidade'], search: ['observacoes'], label: ['data'], defaultSort: 'data:desc',
  },
  {
    key: 'reservas', title: 'Reservas de Estoque', singular: 'Reserva', module: 'estoque',
    fields: [
      ref('produto_id', 'Produto', 'produtos', { required: true, span: 2 }),
      ref('deposito_id', 'Depósito', 'depositos', { required: true }),
      num('quantidade', 'Quantidade', { required: true, min: 0.001 }),
      ref('pessoa_id', 'Cliente', 'pessoas'),
      text('referencia', 'Referência (pedido, etc.)'),
      date('validade', 'Validade'),
      select('status', 'Situação', [['ativa', 'Ativa'], ['cancelada', 'Cancelada'], ['baixada', 'Baixada']].map(([value, label]) => ({ value, label })), { default: 'ativa', filter: true }),
    ],
    columns: ['produto_id', 'deposito_id', 'quantidade', 'pessoa_id', 'validade', 'status'], search: ['referencia'], label: ['referencia'], status: 'status',
    actions: [{ key: 'cancelar', label: 'Cancelar reserva', when: { field: 'status', in: ['ativa'] }, confirm: 'Cancelar esta reserva?' }],
  },
];

function color2() { return { key: 'cor', label: 'Cor', type: 'color' as const }; }
void int;
