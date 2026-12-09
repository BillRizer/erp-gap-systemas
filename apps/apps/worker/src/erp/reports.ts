import ExcelJS from 'exceljs';
import { pool } from './infra';

type Col = [key: string, label: string, kind?: 'money' | 'num' | 'date'];
interface Def { cols: Col[]; sql: string; /** parâmetros além do tenant: 'from' | 'to' | 'dep' */ args: ('from' | 'to' | 'dep')[] }

const NOME = (alias: string, ref: string) => `(SELECT data->>'nome' FROM erp_records ${alias} WHERE ${alias}.id = (${ref})::uuid AND ${alias}.tenant_id=$1)`;
const L = `tenant_id=$1 AND resource='lancamentos' AND deleted_at IS NULL`;
const V = `tenant_id=$1 AND resource='vendas' AND deleted_at IS NULL AND data->>'status'='faturado' AND data->>'data_faturamento' BETWEEN $2 AND $3`;

export const DEFS: Record<string, Def> = {
  'fin-fluxo-caixa': { args: ['from', 'to'], cols: [['dia', 'Dia', 'date'], ['receitas_previstas', 'Receitas previstas', 'money'], ['despesas_previstas', 'Despesas previstas', 'money'], ['receitas_realizadas', 'Receitas realizadas', 'money'], ['despesas_realizadas', 'Despesas realizadas', 'money'], ['saldo_previsto', 'Saldo previsto', 'money']],
    sql: `SELECT data->>'vencimento' dia,
      SUM(CASE WHEN data->>'tipo'='receita' THEN (data->>'valor')::numeric ELSE 0 END)::float8 receitas_previstas,
      SUM(CASE WHEN data->>'tipo'='despesa' THEN (data->>'valor')::numeric ELSE 0 END)::float8 despesas_previstas,
      SUM(CASE WHEN data->>'tipo'='receita' AND data->>'situacao'='pago' THEN (data->>'valor_pago')::numeric ELSE 0 END)::float8 receitas_realizadas,
      SUM(CASE WHEN data->>'tipo'='despesa' AND data->>'situacao'='pago' THEN (data->>'valor_pago')::numeric ELSE 0 END)::float8 despesas_realizadas,
      SUM(CASE WHEN data->>'tipo'='receita' THEN (data->>'valor')::numeric ELSE -(data->>'valor')::numeric END)::float8 saldo_previsto
      FROM erp_records WHERE ${L} AND data->>'situacao' <> 'cancelado' AND data->>'vencimento' BETWEEN $2 AND $3 GROUP BY 1 ORDER BY 1` },
  'fin-receber': { args: ['from', 'to'], cols: [['vencimento', 'Vencimento', 'date'], ['cliente', 'Cliente'], ['descricao', 'Descrição'], ['valor', 'Valor', 'money']],
    sql: `SELECT data->>'vencimento' vencimento, ${NOME('p', "l.data->>'pessoa_id'")} cliente, data->>'descricao' descricao, (data->>'valor')::float8 valor FROM erp_records l WHERE ${L} AND data->>'tipo'='receita' AND data->>'situacao'='pendente' AND data->>'vencimento' BETWEEN $2 AND $3 ORDER BY 1` },
  'fin-pagar': { args: ['from', 'to'], cols: [['vencimento', 'Vencimento', 'date'], ['fornecedor', 'Fornecedor'], ['descricao', 'Descrição'], ['valor', 'Valor', 'money']],
    sql: `SELECT data->>'vencimento' vencimento, ${NOME('p', "l.data->>'pessoa_id'")} fornecedor, data->>'descricao' descricao, (data->>'valor')::float8 valor FROM erp_records l WHERE ${L} AND data->>'tipo'='despesa' AND data->>'situacao'='pendente' AND data->>'vencimento' BETWEEN $2 AND $3 ORDER BY 1` },
  'fin-dre': { args: ['from', 'to'], cols: [['grupo', 'Grupo'], ['receitas', 'Receitas', 'money'], ['despesas', 'Despesas', 'money'], ['resultado', 'Resultado', 'money']],
    sql: `SELECT COALESCE(${NOME('c', "l.data->>'plano_conta_id'")}, '(sem plano de contas)') grupo,
      SUM(CASE WHEN data->>'tipo'='receita' THEN (data->>'valor_pago')::numeric ELSE 0 END)::float8 receitas,
      SUM(CASE WHEN data->>'tipo'='despesa' THEN (data->>'valor_pago')::numeric ELSE 0 END)::float8 despesas,
      SUM(CASE WHEN data->>'tipo'='receita' THEN (data->>'valor_pago')::numeric ELSE -(data->>'valor_pago')::numeric END)::float8 resultado
      FROM erp_records l WHERE ${L} AND data->>'situacao'='pago' AND data->>'data_quitacao' BETWEEN $2 AND $3 GROUP BY 1 ORDER BY 1` },
  'ven-periodo': { args: ['from', 'to'], cols: [['codigo', 'Pedido'], ['data', 'Faturamento', 'date'], ['cliente', 'Cliente'], ['vendedor', 'Vendedor'], ['total', 'Total', 'money']],
    sql: `SELECT code codigo, data->>'data_faturamento' data, ${NOME('p', "v.data->>'cliente_id'")} cliente, ${NOME('q', "v.data->>'vendedor_id'")} vendedor, (data->>'total')::float8 total FROM erp_records v WHERE ${V} ORDER BY 2, 1` },
  'ven-vendedor': { args: ['from', 'to'], cols: [['vendedor', 'Vendedor'], ['pedidos', 'Pedidos', 'num'], ['total', 'Total', 'money']],
    sql: `SELECT COALESCE(${NOME('q', "v.data->>'vendedor_id'")}, '(sem vendedor)') vendedor, count(*)::int pedidos, SUM((data->>'total')::numeric)::float8 total FROM erp_records v WHERE ${V} GROUP BY 1 ORDER BY total DESC` },
  'ven-produto': { args: ['from', 'to'], cols: [['produto', 'Produto'], ['quantidade', 'Quantidade', 'num'], ['total', 'Total', 'money']],
    sql: `SELECT COALESCE(${NOME('p', "i->>'produto_id'")}, '?') produto, SUM((i->>'quantidade')::numeric)::float8 quantidade, SUM((i->>'total')::numeric)::float8 total FROM erp_records v CROSS JOIN LATERAL jsonb_array_elements(v.data->'itens') i WHERE ${V} GROUP BY 1 ORDER BY total DESC` },
  'ven-cliente': { args: ['from', 'to'], cols: [['cliente', 'Cliente'], ['pedidos', 'Pedidos', 'num'], ['total', 'Total', 'money']],
    sql: `SELECT COALESCE(${NOME('p', "v.data->>'cliente_id'")}, '?') cliente, count(*)::int pedidos, SUM((data->>'total')::numeric)::float8 total FROM erp_records v WHERE ${V} GROUP BY 1 ORDER BY total DESC` },
  'com-periodo': { args: ['from', 'to'], cols: [['numero', 'Nota'], ['data', 'Entrada', 'date'], ['fornecedor', 'Fornecedor'], ['total', 'Total', 'money']],
    sql: `SELECT data->>'numero' numero, data->>'data_entrada' data, ${NOME('p', "n.data->>'fornecedor_id'")} fornecedor, (data->>'total')::float8 total FROM erp_records n WHERE tenant_id=$1 AND resource='notas-entrada' AND deleted_at IS NULL AND data->>'status'='lancado' AND data->>'data_entrada' BETWEEN $2 AND $3 ORDER BY 2` },
  'com-fornecedor': { args: ['from', 'to'], cols: [['fornecedor', 'Fornecedor'], ['notas', 'Notas', 'num'], ['total', 'Total', 'money']],
    sql: `SELECT COALESCE(${NOME('p', "n.data->>'fornecedor_id'")}, '?') fornecedor, count(*)::int notas, SUM((data->>'total')::numeric)::float8 total FROM erp_records n WHERE tenant_id=$1 AND resource='notas-entrada' AND deleted_at IS NULL AND data->>'status'='lancado' AND data->>'data_entrada' BETWEEN $2 AND $3 GROUP BY 1 ORDER BY total DESC` },
  'crm-aniversariantes': { args: ['from'], cols: [['nome', 'Nome'], ['nascimento', 'Nascimento', 'date'], ['telefone', 'Telefone'], ['email', 'E-mail']],
    sql: `SELECT data->>'nome' nome, data->>'data_nascimento' nascimento, data->>'telefone' telefone, data->>'email' email FROM erp_records WHERE tenant_id=$1 AND resource='pessoas' AND deleted_at IS NULL AND data->>'ativo' IS DISTINCT FROM 'false' AND substr(data->>'data_nascimento',6,2) = substr($2,6,2) ORDER BY substr(data->>'data_nascimento',9,2)` },
  'crm-inativos': { args: ['from', 'to'], cols: [['cliente', 'Cliente'], ['telefone', 'Telefone'], ['ultima_compra', 'Última compra', 'date']],
    sql: `WITH u AS (SELECT data->>'cliente_id' c, max(data->>'data_faturamento') ultima, bool_or(data->>'data_faturamento' BETWEEN $2 AND $3) no_periodo FROM erp_records WHERE ${V.replace(" AND data->>'data_faturamento' BETWEEN $2 AND $3", '')} GROUP BY 1)
      SELECT p.data->>'nome' cliente, p.data->>'telefone' telefone, u.ultima ultima_compra
      FROM erp_records p LEFT JOIN u ON u.c = p.id::text
      WHERE p.tenant_id=$1 AND p.resource='pessoas' AND p.deleted_at IS NULL AND p.data->'rotulos' ? 'cliente' AND p.data->>'ativo' IS DISTINCT FROM 'false' AND COALESCE(u.no_periodo, false) = false ORDER BY 1` },
  'est-posicao': { args: ['dep'], cols: [['sku', 'SKU'], ['produto', 'Produto'], ['saldo', 'Saldo', 'num'], ['custo', 'Custo unit.', 'money'], ['valor', 'Valor em estoque', 'money']],
    sql: `SELECT p.data->>'sku' sku, p.data->>'nome' produto, COALESCE(s.s,0)::float8 saldo, COALESCE((p.data->>'preco_custo')::numeric,0)::float8 custo, (COALESCE(s.s,0)*COALESCE((p.data->>'preco_custo')::numeric,0))::float8 valor
      FROM erp_records p LEFT JOIN (SELECT data->>'produto_id' pid, SUM((data->>'qtd_assinada')::numeric) s FROM erp_records WHERE tenant_id=$1 AND resource='movimentacoes' AND deleted_at IS NULL AND ($2::text IS NULL OR data->>'deposito_id'=$2) GROUP BY 1) s ON s.pid=p.id::text
      WHERE p.tenant_id=$1 AND p.resource='produtos' AND p.deleted_at IS NULL AND p.data->>'tipo'<>'servico' AND p.data->>'controla_estoque' IS DISTINCT FROM 'false' ORDER BY 2` },
  'est-minimo': { args: [], cols: [['sku', 'SKU'], ['produto', 'Produto'], ['saldo', 'Saldo', 'num'], ['minimo', 'Mínimo', 'num']],
    sql: `SELECT p.data->>'sku' sku, p.data->>'nome' produto, COALESCE(s.s,0)::float8 saldo, (p.data->>'estoque_minimo')::float8 minimo
      FROM erp_records p LEFT JOIN (SELECT data->>'produto_id' pid, SUM((data->>'qtd_assinada')::numeric) s FROM erp_records WHERE tenant_id=$1 AND resource='movimentacoes' AND deleted_at IS NULL GROUP BY 1) s ON s.pid=p.id::text
      WHERE p.tenant_id=$1 AND p.resource='produtos' AND p.deleted_at IS NULL AND COALESCE((p.data->>'estoque_minimo')::numeric,0)>0 AND COALESCE(s.s,0) < (p.data->>'estoque_minimo')::numeric ORDER BY 2` },
  'est-abc': { args: ['from', 'to'], cols: [['produto', 'Produto'], ['total', 'Faturamento', 'money'], ['pct', '% acumulado', 'num'], ['classe', 'Classe']],
    sql: `WITH t AS (SELECT COALESCE(${NOME('p', "i->>'produto_id'")}, '?') produto, SUM((i->>'total')::numeric) total FROM erp_records v CROSS JOIN LATERAL jsonb_array_elements(v.data->'itens') i WHERE ${V} GROUP BY 1),
      a AS (SELECT produto, total, SUM(total) OVER (ORDER BY total DESC, produto) acc, SUM(total) OVER () tot FROM t)
      SELECT produto, total::float8 total, ROUND((acc/NULLIF(tot,0))*100,2)::float8 pct, CASE WHEN acc/NULLIF(tot,0) <= 0.8 THEN 'A' WHEN acc/NULLIF(tot,0) <= 0.95 THEN 'B' ELSE 'C' END classe FROM a ORDER BY total DESC` },
  'est-movimentacoes': { args: ['from', 'to'], cols: [['data', 'Data', 'date'], ['tipo', 'Tipo'], ['produto', 'Produto'], ['quantidade', 'Qtd. assinada', 'num'], ['documento', 'Documento']],
    sql: `SELECT data->>'data' data, data->>'tipo' tipo, ${NOME('p', "m.data->>'produto_id'")} produto, (data->>'qtd_assinada')::float8 quantidade, data->>'documento' documento FROM erp_records m WHERE tenant_id=$1 AND resource='movimentacoes' AND deleted_at IS NULL AND data->>'data' BETWEEN $2 AND $3 ORDER BY 1, created_at` },
  'fis-nfe': { args: ['from', 'to'], cols: [['numero', 'Número'], ['data', 'Emissão', 'date'], ['destinatario', 'Destinatário'], ['status', 'Status'], ['total', 'Total', 'money']],
    sql: `SELECT data->>'numero' numero, data->>'data_emissao' data, ${NOME('p', "n.data->>'destinatario_id'")} destinatario, data->>'status' status, (data->>'total')::float8 total FROM erp_records n WHERE tenant_id=$1 AND resource='nfe-emitidas' AND deleted_at IS NULL AND COALESCE(data->>'data_emissao', to_char(created_at,'YYYY-MM-DD')) BETWEEN $2 AND $3 ORDER BY 2` },
  'ser-os': { args: ['from', 'to'], cols: [['codigo', 'OS'], ['data', 'Data', 'date'], ['cliente', 'Cliente'], ['status', 'Status'], ['total', 'Total', 'money']],
    sql: `SELECT code codigo, data->>'data' data, ${NOME('p', "o.data->>'cliente_id'")} cliente, data->>'status' status, (data->>'total')::float8 total FROM erp_records o WHERE tenant_id=$1 AND resource='ordens-servico' AND deleted_at IS NULL AND data->>'data' BETWEEN $2 AND $3 ORDER BY 2` },
  'age-agenda': { args: ['from', 'to'], cols: [['data', 'Data', 'date'], ['hora', 'Hora'], ['pessoa', 'Pessoa'], ['servico', 'Serviço'], ['status', 'Status']],
    sql: `SELECT data->>'data' data, data->>'hora' hora, ${NOME('p', "a.data->>'pessoa_id'")} pessoa, data->>'servico' servico, data->>'status' status FROM erp_records a WHERE tenant_id=$1 AND resource='agendamentos' AND deleted_at IS NULL AND data->>'data' BETWEEN $2 AND $3 ORDER BY 1, 2` },
  'rh-colaboradores': { args: [], cols: [['nome', 'Nome'], ['admissao', 'Admissão', 'date'], ['salario', 'Salário', 'money']],
    sql: `SELECT data->>'nome' nome, data->>'data_admissao' admissao, (data->>'salario')::float8 salario FROM erp_records WHERE tenant_id=$1 AND resource='colaboradores' AND deleted_at IS NULL AND data->>'data_demissao' IS NULL ORDER BY 1` },
  'con-ativos': { args: [], cols: [['codigo', 'Contrato'], ['cliente', 'Cliente'], ['valor', 'Valor', 'money'], ['periodicidade', 'Periodicidade'], ['mensal', 'Equivalente mensal', 'money']],
    sql: `SELECT code codigo, ${NOME('p', "c.data->>'cliente_id'")} cliente, (data->>'valor')::float8 valor, data->>'periodicidade' periodicidade,
      ((data->>'valor')::numeric / CASE data->>'periodicidade' WHEN 'bimestral' THEN 2 WHEN 'trimestral' THEN 3 WHEN 'semestral' THEN 6 WHEN 'anual' THEN 12 ELSE 1 END)::float8 mensal
      FROM erp_records c WHERE tenant_id=$1 AND resource='contratos' AND deleted_at IS NULL AND data->>'status'='ativo' ORDER BY 2` },
  'fro-vencimentos': { args: [], cols: [['placa', 'Placa'], ['descricao', 'Veículo'], ['licenciamento', 'Licenciamento', 'date'], ['seguro', 'Seguro', 'date']],
    sql: `SELECT data->>'placa' placa, data->>'descricao' descricao, data->>'licenciamento_vencimento' licenciamento, data->>'seguro_vencimento' seguro FROM erp_records WHERE tenant_id=$1 AND resource='veiculos' AND deleted_at IS NULL ORDER BY LEAST(COALESCE(data->>'licenciamento_vencimento','9999'), COALESCE(data->>'seguro_vencimento','9999'))` },
};

const fmtDate = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(8, 10) + '/' + v.slice(5, 7) + '/' + v.slice(0, 4) : (v ?? ''));
const csvCell = (v: unknown) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export async function buildReport(tenantId: string, key: string, p: { from: string; to: string; deposito_id?: string; formato: 'xlsx' | 'csv' }, title: string) {
  const def = DEFS[key];
  if (!def) throw new Error(`Relatório desconhecido: ${key}`);
  const args: unknown[] = [tenantId];
  for (const a of def.args) args.push(a === 'from' ? p.from : a === 'to' ? p.to : p.deposito_id ?? null);
  const { rows } = await pool.query(def.sql, args);
  if (p.formato === 'csv') {
    const lines = [def.cols.map((c) => csvCell(c[1])).join(';'), ...rows.map((r) => def.cols.map(([k, , t]) => csvCell(t === 'date' ? fmtDate(r[k]) : t === 'money' || t === 'num' ? String(r[k] ?? '').replace('.', ',') : r[k])).join(';'))];
    return { body: Buffer.from('﻿' + lines.join('\r\n')), contentType: 'text/csv; charset=utf-8', ext: 'csv', rows: rows.length };
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(title.slice(0, 31).replace(/[\\/*?:[\]]/g, ' '));
  ws.addRow([title]).font = { bold: true, size: 14 };
  ws.addRow([`Período: ${fmtDate(p.from)} a ${fmtDate(p.to)}`]);
  ws.addRow([]);
  const head = ws.addRow(def.cols.map((c) => c[1]));
  head.font = { bold: true };
  head.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } }; });
  for (const r of rows) ws.addRow(def.cols.map(([k, , t]) => (t === 'date' ? fmtDate(r[k]) : t === 'money' || t === 'num' ? (r[k] === null || r[k] === undefined ? null : Number(r[k])) : r[k] ?? '')));
  def.cols.forEach(([, label, t], i) => { const c = ws.getColumn(i + 1); c.width = Math.max(14, label.length + 4); if (t === 'money') c.numFmt = '"R$" #,##0.00'; });
  ws.getColumn(1).width = 26;
  return { body: Buffer.from(await wb.xlsx.writeBuffer()), contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx', rows: rows.length };
}
