import type { ResourceRules } from './rule.types';
import { agendamentosRules, formasPagamentoRules, pessoasRules, planosRules, produtosRules } from './cadastros.rules';
import { entreDepositosRules, movimentacoesRules, reservasRules } from './estoque.rules';

import { agrupamentosRules, caixasRules, consignadosRules, devolucoesRules, pdvVendasRules, promocoesRules, valesRules } from './vendas-extra.rules';
import { osRules, vendasRules } from './doc.rules';
import { boletosRules, chequesRules, extratoRules, lancamentosRules, transferenciasRules } from './financeiro.rules';
import { cotacoesRules, notasEntradaRules, ordensCompraRules } from './compras.rules';
import { colaboradoresRules, contasRules, contratosRules, expedicaoRules, inutilizacaoRules, operacoesFiscaisRules, veiculosRules } from './misc.rules';

import { anunciosRules, lojasRules, pedidosImportadosRules, syncRules } from './integ.rules';
import { nfeRules } from '../fiscal/nfe.service';

export const RULES: Record<string, ResourceRules | undefined> = {
  pessoas: pessoasRules,
  produtos: produtosRules,
  'planos-contas': planosRules,
  'formas-pagamento': formasPagamentoRules,
  agendamentos: agendamentosRules,
  movimentacoes: movimentacoesRules,
  'entre-depositos': entreDepositosRules,
  reservas: reservasRules,
  vendas: vendasRules, 'ordens-servico': osRules, vales: valesRules, devolucoes: devolucoesRules, agrupamentos: agrupamentosRules,
  consignados: consignadosRules, promocoes: promocoesRules, 'pdv-caixas': caixasRules, 'pdv-vendas': pdvVendasRules,
  lancamentos: lancamentosRules, transferencias: transferenciasRules, cheques: chequesRules, boletos: boletosRules, 'extrato-itens': extratoRules,
  cotacoes: cotacoesRules, 'ordens-compra': ordensCompraRules, 'notas-entrada': notasEntradaRules,
  'contas-bancarias': contasRules, contratos: contratosRules, colaboradores: colaboradoresRules, veiculos: veiculosRules,
  'ordens-exp': expedicaoRules, 'operacoes-fiscais': operacoesFiscaisRules, 'nfe-inutilizadas': inutilizacaoRules, 'nfe-emitidas': nfeRules, 'integ-lojas': lojasRules, 'integ-produtos': anunciosRules, 'integ-pedidos': pedidosImportadosRules, 'integ-sync': syncRules,
};
