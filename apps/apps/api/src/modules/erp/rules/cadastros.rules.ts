import { BadRequestException } from '@nestjs/common';
import type { ResourceRules } from './rule.types';
import { digits } from '../lib/doc-validators';
import { saldosEmLote } from '../lib/stock';

export const pessoasRules: ResourceRules = {
  beforeSave(_c, d) {
    const n = d.documento ? digits(String(d.documento)).length : 0;
    if (n && d.tipo_pessoa === 'F' && n !== 11) throw new BadRequestException('Pessoa Física exige CPF (11 dígitos)');
    if (n && d.tipo_pessoa === 'J' && n !== 14) throw new BadRequestException('Pessoa Jurídica exige CNPJ (14 dígitos)');
    if (d.tipo_pessoa === 'J' && !d.razao_social) d.razao_social = d.nome;
    if (d.ie && d.ie_indicador === '9') throw new BadRequestException('Não contribuinte não deve ter Inscrição Estadual');
    return d;
  },
};

export const produtosRules: ResourceRules = {
  beforeSave(_c, d, existing) {
    if (d.preco_venda !== undefined && d.preco_custo !== undefined && d.preco_custo > 0 && d.markup === undefined) {
      d.markup = Math.round(((d.preco_venda - d.preco_custo) / d.preco_custo) * 10000) / 100;
    }
    if (d.tipo === 'servico') d.controla_estoque = false;
    if (d.tipo !== 'kit') d.kit_itens = [];
    if (d.tipo === 'kit' && !(d.kit_itens?.length)) throw new BadRequestException('Kit precisa de ao menos um item');
    if (existing && d.kit_itens?.some((i: any) => i.produto_id === existing.id)) throw new BadRequestException('Um kit não pode conter a si mesmo');
    if (d.estoque_maximo && d.estoque_minimo && d.estoque_minimo > d.estoque_maximo) throw new BadRequestException('Estoque mínimo maior que o máximo');
    return d;
  },
  async decorate(ctx, rows) {
    const s = await saldosEmLote(ctx.em, ctx.tenantId, rows.map((r) => r.id));
    return Object.fromEntries(rows.map((r) => [r.id, s[r.id]]));
  },
};

export const planosRules: ResourceRules = {
  beforeSave(_c, d) {
    if (!/^\d+(\.\d+)*$/.test(d.codigo)) throw new BadRequestException('Código deve ser numérico hierárquico (ex.: 1.01.001)');
    return d;
  },
};

export const formasPagamentoRules: ResourceRules = {
  beforeSave(_c, d) {
    if (d.baixa_automatica && (d.parcelas > 1 || d.prazo_primeira > 0)) throw new BadRequestException('Quitação automática só vale para pagamento à vista (1 parcela, prazo 0)');
    return d;
  },
};

export const agendamentosRules: ResourceRules = {
  beforeSave(_c, d) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) throw new BadRequestException('Hora inválida (use HH:MM)');
    return d;
  },
};
