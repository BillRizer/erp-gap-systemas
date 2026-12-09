import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ResourceRules, RuleCtx, Rec } from './rule.types';
import { addDays, addMonths, r2, today } from '../lib/finance';
import { criarLancamento } from './financeiro.rules';

// ---------- contas bancárias: saldo calculado ----------
export const contasRules: ResourceRules = {
  /** Saldo = saldo inicial + movimento acumulado (tabela erp_saldo, mantida por trigger). */
  async decorate(ctx, rows) {
    const rs: { conta_id: string; mov: string }[] = await ctx.em.query(`SELECT conta_id, mov FROM erp_saldo WHERE conta_id = ANY($1)`, [rows.map((r) => r.id)]);
    const mov = new Map(rs.map((x) => [x.conta_id, Number(x.mov)]));
    return Object.fromEntries(rows.map((r) => [r.id, { saldo: r2(Number(r.data.saldo_inicial ?? 0) + (mov.get(r.id) ?? 0)) }]));
  },
};

// ---------- contratos ----------
const MESES: Record<string, number> = { mensal: 1, bimestral: 2, trimestral: 3, semestral: 6, anual: 12 };
const primeiraCobranca = (inicio: string, dia: number) => {
  const [y, m] = inicio.split('-').map(Number);
  let d = `${y}-${String(m).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  if (d < inicio) d = addMonths(d, 1);
  return d;
};

export async function gerarCobrancaContrato(ctx: RuleCtx, rec: Rec) {
  const d = rec.data;
  if (d.status !== 'ativo') throw new ConflictException('Contrato não está ativo');
  const venc: string = d.proxima_cobranca;
  const l = await criarLancamento(ctx, {
    tipo: 'receita', descricao: `Contrato ${rec.code} - ${d.descricao} (${venc.slice(0, 7)})`, valor: Number(d.valor), vencimento: venc, pessoa_id: d.cliente_id,
    origem: 'contrato', origem_id: rec.id, plano_conta_id: d.plano_conta_id, forma_pagamento_id: d.forma_pagamento_id,
  });
  const prox = addMonths(venc, MESES[d.periodicidade] ?? 1);
  const encerra = d.fim && prox > d.fim;
  await ctx.erp.patchData(ctx, 'contratos', rec.id, { proxima_cobranca: prox, ...(encerra ? { status: 'encerrado' } : {}) });
  return l;
}

export const contratosRules: ResourceRules = {
  beforeSave(_c, d, existing) {
    if (d.fim && d.fim < d.inicio) throw new BadRequestException('Fim anterior ao início');
    d.status = existing?.data.status ?? 'ativo';
    d.proxima_cobranca = existing?.data.proxima_cobranca ?? primeiraCobranca(d.inicio, d.dia_vencimento);
    return d;
  },
  lockedReason: (r) => (r.data.status === 'encerrado' ? 'Contrato encerrado.' : null),
  actions: {
    async gerar_cobranca(ctx, rec) { const l = await gerarCobrancaContrato(ctx, rec); return { lancamento_id: l.id }; },
    async suspender(ctx, rec) { await ctx.erp.patchData(ctx, 'contratos', rec.id, { status: 'suspenso' }); },
    async reativar(ctx, rec) {
      let prox: string = rec.data.proxima_cobranca;
      while (prox < today()) prox = addMonths(prox, MESES[rec.data.periodicidade] ?? 1); // não gera cobranças retroativas do período suspenso
      await ctx.erp.patchData(ctx, 'contratos', rec.id, { status: 'ativo', proxima_cobranca: prox });
    },
    async encerrar(ctx, rec) { await ctx.erp.patchData(ctx, 'contratos', rec.id, { status: 'encerrado' }); },
  },
};

// ---------- RH / Frota ----------
export const colaboradoresRules: ResourceRules = {
  beforeSave(_c, d) {
    if (d.data_demissao && d.data_demissao < d.data_admissao) throw new BadRequestException('Demissão anterior à admissão');
    if (d.data_demissao) d.ativo = false;
    return d;
  },
};

export const veiculosRules: ResourceRules = {
  beforeSave(_c, d) {
    d.placa = String(d.placa).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(d.placa)) throw new BadRequestException('Placa inválida (use AAA0A00 ou AAA0000)');
    if (d.chassi && d.chassi.length !== 17) throw new BadRequestException('Chassi deve ter 17 caracteres');
    return d;
  },
};

// ---------- expedição ----------
export const expedicaoRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    const [v] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'vendas', [d.venda_id]);
    if (!v || v.data.status !== 'faturado') throw new BadRequestException('A expedição exige um pedido faturado');
    d.cliente_id = v.data.cliente_id;
    d.status = existing?.data.status ?? d.status ?? 'separacao';
    return d;
  },
  lockedReason: (r) => (['entregue', 'cancelada'].includes(r.data.status) ? `Ordem ${r.data.status}.` : null),
  actions: {
    async despachar(ctx, rec) { await ctx.erp.patchData(ctx, 'ordens-exp', rec.id, { status: 'despachada', data_despacho: today() }); },
    async entregar(ctx, rec) { await ctx.erp.patchData(ctx, 'ordens-exp', rec.id, { status: 'entregue' }); },
    async cancelar(ctx, rec) { await ctx.erp.patchData(ctx, 'ordens-exp', rec.id, { status: 'cancelada' }); },
  },
};

// ---------- fiscal (cadastros) ----------
export const operacoesFiscaisRules: ResourceRules = {
  beforeSave(_c, d) {
    for (const k of ['cfop_dentro', 'cfop_fora']) if (!/^[1-7]\d{3}$/.test(d[k])) throw new BadRequestException('CFOP inválido (4 dígitos iniciando em 1-7)');
    if (d.tipo === 'saida' && (!d.cfop_dentro.startsWith('5') || !d.cfop_fora.startsWith('6'))) throw new BadRequestException('Saída: CFOP interno inicia com 5 e interestadual com 6');
    if (d.tipo === 'entrada' && (!d.cfop_dentro.startsWith('1') || !d.cfop_fora.startsWith('2'))) throw new BadRequestException('Entrada: CFOP interno inicia com 1 e interestadual com 2');
    return d;
  },
};

export const inutilizacaoRules: ResourceRules = {
  beforeSave(_c, d, existing) {
    if (existing) throw new ConflictException('Inutilização não pode ser alterada');
    if (d.numero_final < d.numero_inicial) throw new BadRequestException('Número final menor que o inicial');
    if (String(d.justificativa).length < 15) throw new BadRequestException('Justificativa deve ter ao menos 15 caracteres');
    d.status = 'pendente';
    return d;
  },
  lockedReason: () => 'Inutilização enviada não pode ser alterada.',
};

void addDays;
