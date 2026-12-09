import { BadRequestException, ConflictException } from '@nestjs/common';
import { SignedXml } from 'xml-crypto';
import { ErpJob } from '@repo/shared';
import type { Rec, ResourceRules, RuleCtx } from '../rules/rule.types';
import { getConfig, r2, today } from '../lib/finance';
import { JobsService } from '../jobs.service';
import { StorageService } from '../storage.service';
import { CertificateService, type CertInfo } from './certificate.service';
import { montarEventoCancelamento, montarNfe, UF_CODE, type Endereco, type NfeItem } from './nfe-xml';

const C14N = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315';

export function assinar(xml: string, refXpath: string, idAttr: string, pem: CertInfo['pem'], insertAfterXpath: string): string {
  const sig = new SignedXml({ privateKey: pem.key, publicCert: pem.cert, canonicalizationAlgorithm: C14N, signatureAlgorithm: 'http://www.w3.org/2000/09/xmldsig#rsa-sha1' });
  sig.addReference({ xpath: refXpath.replace('$ID', idAttr), transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature', C14N], digestAlgorithm: 'http://www.w3.org/2000/09/xmldsig#sha1' });
  sig.computeSignature(xml, { location: { reference: insertAfterXpath, action: 'after' } });
  return sig.getSignedXml();
}

const endOf = (d: Record<string, any>): Endereco => ({
  logradouro: d.logradouro, numero: d.numero, complemento: d.complemento, bairro: d.bairro, cidade: d.cidade, uf: d.uf, cep: d.cep, codigo_ibge: d.codigo_ibge, telefone: d.telefone,
});
const faltando = (e: Endereco) => (['logradouro', 'bairro', 'cidade', 'uf', 'cep', 'codigo_ibge'] as const).filter((k) => !e[k]);

async function configFiscal(ctx: RuleCtx) {
  const [row] = await ctx.em.query(`SELECT id, data FROM erp_records WHERE tenant_id=$1 AND resource='config-fiscal' AND deleted_at IS NULL LIMIT 1 FOR UPDATE`, [ctx.tenantId]);
  if (!row) throw new BadRequestException('Configure Fiscal › Configurações NF-e antes de emitir');
  return row as { id: string; data: Record<string, any> };
}

/** Calcula totais no servidor. O imposto "oficial" é calculado na montagem do XML. */
export const nfeRules: ResourceRules = {
  async beforeSave(ctx, d, existing) {
    d.status = existing?.data.status ?? 'rascunho';
    let sub = 0;
    for (const i of d.itens) {
      i.desconto_pct = Number(i.desconto_pct ?? 0);
      i.total = r2(i.quantidade * i.preco_unitario * (1 - i.desconto_pct / 100));
      sub += i.total;
    }
    d.total_produtos = r2(sub);
    d.total = r2(sub * (1 - Number(d.desconto_pct ?? 0) / 100) + Number(d.frete ?? 0));
    d.total_icms = existing?.data.total_icms ?? 0;
    return d;
  },
  lockedReason: (r) => (['processando', 'autorizada', 'cancelada'].includes(r.data.status) ? `NF-e ${r.data.status}: não pode ser alterada.` : null),
  async beforeDelete(_c, rec) { if (rec.data.status !== 'rascunho' && rec.data.status !== 'rejeitada') throw new ConflictException('Só rascunhos/rejeitadas podem ser excluídas'); },
  actions: {
    async emitir(ctx, rec) {
      if (!['rascunho', 'rejeitada'].includes(rec.data.status)) throw new ConflictException('NF-e já foi transmitida');
      const cert = await ctx.erp.svc(CertificateService).load(ctx.tenantId);
      if (cert.validade < today()) throw new BadRequestException(`Certificado A1 vencido em ${cert.validade}`);
      const cfg = await configFiscal(ctx);
      const d = rec.data;
      const [empresa] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'empresas', [cfg.data.empresa_id]);
      if (!empresa) throw new BadRequestException('Configure a empresa emitente');
      const emitEnd = endOf(empresa.data);
      if (faltando(emitEnd).length) throw new BadRequestException(`Endereço da empresa emitente incompleto: ${faltando(emitEnd).join(', ')}`);
      if (!empresa.data.ie) throw new BadRequestException('Inscrição Estadual da empresa emitente é obrigatória');
      const [dest] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'pessoas', [d.destinatario_id]);
      if (!dest?.data.documento) throw new BadRequestException('Destinatário sem CPF/CNPJ');
      const destEnd = endOf(dest.data);
      if (faltando(destEnd).length) throw new BadRequestException(`Endereço do destinatário incompleto: ${faltando(destEnd).join(', ')}`);
      const [op] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'operacoes-fiscais', [d.operacao_id]);
      const mesmaUF = destEnd.uf === emitEnd.uf;
      const prods = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'produtos', d.itens.map((i: any) => i.produto_id));
      const byId = new Map(prods.map((p) => [p.id, p]));
      const unids = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'unidades-medida', prods.map((p) => p.data.unidade_id));
      const ubyId = new Map(unids.map((u) => [u.id, u]));
      const grupos = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'grupos-tributarios', [...new Set([cfg.data.grupo_tributario_padrao_id, ...d.itens.map((i: any) => i.grupo_tributario_id), ...prods.map((p) => p.data.grupo_tributario_id)].filter(Boolean))]);
      const gby = new Map(grupos.map((g) => [g.id, g]));
      const itens: NfeItem[] = d.itens.map((i: any, n: number) => {
        const p = byId.get(i.produto_id)!;
        if (!/^\d{8}$/.test(String(p.data.ncm ?? '').replace(/\D/g, ''))) throw new BadRequestException(`Item ${n + 1} (${p.data.nome}): NCM inválido (8 dígitos)`);
        const g = gby.get(i.grupo_tributario_id ?? p.data.grupo_tributario_id ?? cfg.data.grupo_tributario_padrao_id);
        if (!g) throw new BadRequestException(`Item ${n + 1} (${p.data.nome}): sem grupo tributário`);
        const bruto = i.quantidade * i.preco_unitario;
        return {
          produto: { id: p.id, sku: p.data.sku, nome: p.data.nome, gtin: p.data.gtin, ncm: p.data.ncm, cest: p.data.cest, origem: p.data.origem ?? '0', unidade: ubyId.get(p.data.unidade_id)?.data.sigla ?? 'UN' },
          quantidade: i.quantidade, preco_unitario: i.preco_unitario, desconto: r2(bruto - i.total), total: i.total, cfop: mesmaUF ? op.data.cfop_dentro : op.data.cfop_fora,
          trib: { cst_icms: g.data.cst_icms, aliq_icms: Number(g.data.aliq_icms ?? 0), red_bc_icms: Number(g.data.red_bc_icms ?? 0), cst_pis: g.data.cst_pis ?? '49', aliq_pis: Number(g.data.aliq_pis ?? 0), cst_cofins: g.data.cst_cofins ?? '49', aliq_cofins: Number(g.data.aliq_cofins ?? 0) },
        };
      });
      const numero = Number(cfg.data.proximo_numero);
      const { xml, chave, totais } = montarNfe({
        ambiente: cfg.data.ambiente, serie: Number(cfg.data.serie), numero, emissao: new Date(), natOp: op.data.natureza_operacao, finalidade: op.data.finalidade ?? '1', tpNF: op.data.tipo === 'entrada' ? '0' : '1',
        emitente: { cnpj: empresa.data.cnpj, razao: empresa.data.razao_social, fantasia: empresa.data.nome, ie: empresa.data.ie, crt: empresa.data.regime_tributario, end: emitEnd },
        destinatario: { doc: dest.data.documento, nome: dest.data.razao_social ?? dest.data.nome, ie: dest.data.ie, indIE: dest.data.ie_indicador ?? '9', email: dest.data.email, end: destEnd },
        itens, frete: Number(d.frete ?? 0), desconto: r2(d.total_produtos * (Number(d.desconto_pct ?? 0) / 100)), modFrete: d.modalidade_frete ?? '9', tPag: d.forma_pagamento ?? '90',
        infCpl: [cfg.data.info_complementar, d.info_complementar].filter(Boolean).join(' | ') || undefined,
      });
      const signed = assinar(xml, `//*[@Id='$ID']`, `NFe${chave}`, cert.pem, `//*[local-name(.)='infNFe']`);
      const xmlKey = `tenants/${ctx.tenantId}/nfe/${chave}.xml`;
      await ctx.erp.svc(StorageService).put(xmlKey, signed, 'application/xml');
      await ctx.erp.patchData(ctx, 'config-fiscal', cfg.id, { proximo_numero: numero + 1 });
      await ctx.erp.patchData(ctx, 'nfe-emitidas', rec.id, { status: 'processando', numero, serie: Number(cfg.data.serie), chave, xml_key: xmlKey, data_emissao: today(), total_icms: r2(totais.vICMS), total: r2(totais.vNF), motivo: null, uf: emitEnd.uf, ambiente: cfg.data.ambiente });
      await ctx.erp.createIn(ctx, 'nfe-logs', { nfe_id: rec.id, etapa: 'assinatura', mensagem: `XML montado e assinado (chave ${chave})` }, { skipValidate: true });
      // atraso curto: o worker só deve ler depois do commit desta transação
      await ctx.erp.svc(JobsService).enqueue(ctx.tenantId, ctx.userId, ErpJob.NfeTransmit, `Transmitir NF-e ${numero}`, { nfeId: rec.id, kind: 'autorizacao' }, { delay: 2500 });
      return { ok: true, numero, chave };
    },
    async cancelar(ctx, rec, p) {
      if (rec.data.status !== 'autorizada') throw new ConflictException('Só NF-e autorizada pode ser cancelada');
      const just = String(p.justificativa ?? '').trim();
      if (just.length < 15) throw new BadRequestException('Justificativa deve ter ao menos 15 caracteres');
      const cert = await ctx.erp.svc(CertificateService).load(ctx.tenantId);
      const cfg = await configFiscal(ctx);
      const [empresa] = await ctx.erp.findMany(ctx.em, ctx.tenantId, 'empresas', [cfg.data.empresa_id]);
      const { xml, id } = montarEventoCancelamento({ cUF: UF_CODE[rec.data.uf], ambiente: rec.data.ambiente, cnpj: empresa.data.cnpj, chave: rec.data.chave, protocolo: rec.data.protocolo, justificativa: just });
      const signed = assinar(xml, `//*[@Id='$ID']`, id, cert.pem, `//*[local-name(.)='infEvento']`);
      const key = `tenants/${ctx.tenantId}/nfe/${rec.data.chave}-cancelamento.xml`;
      await ctx.erp.svc(StorageService).put(key, signed, 'application/xml');
      await ctx.erp.createIn(ctx, 'nfe-eventos', { nfe_id: rec.id, tipo: 'Cancelamento', justificativa: just, status: 'pendente' }, { skipValidate: true });
      await ctx.erp.patchData(ctx, 'nfe-emitidas', rec.id, { cancel_xml_key: key });
      await ctx.erp.svc(JobsService).enqueue(ctx.tenantId, ctx.userId, ErpJob.NfeTransmit, `Cancelar NF-e ${rec.data.numero}`, { nfeId: rec.id, kind: 'cancelamento' }, { delay: 2500 });
      return { ok: true };
    },
  },
};

/** NF-e a partir de um pedido faturado. */
export async function gerarNfeDoPedido(ctx: RuleCtx, venda: Rec) {
  if (venda.data.status !== 'faturado') throw new ConflictException('Só pedidos faturados geram NF-e');
  if (venda.data.nfe_id) throw new ConflictException('Este pedido já possui NF-e');
  const cfg = await getConfig(ctx.em, ctx.tenantId);
  const [fiscal] = await ctx.em.query(`SELECT data FROM erp_records WHERE tenant_id=$1 AND resource='config-fiscal' AND deleted_at IS NULL LIMIT 1`, [ctx.tenantId]);
  const opId = fiscal?.data.operacao_padrao_id;
  if (!opId) throw new BadRequestException('Defina a operação fiscal padrão em Fiscal › Configurações NF-e');
  void cfg;
  const nfe = await ctx.erp.createIn(ctx, 'nfe-emitidas', {
    operacao_id: opId, destinatario_id: venda.data.cliente_id, venda_id: venda.id, frete: venda.data.frete ?? 0, desconto_pct: venda.data.desconto_pct ?? 0, forma_pagamento: '90',
    itens: venda.data.itens.map((i: any) => ({ produto_id: i.produto_id, quantidade: i.quantidade, preco_unitario: i.preco_unitario, desconto_pct: i.desconto_pct ?? 0 })),
  });
  await ctx.erp.patchData(ctx, 'vendas', venda.id, { nfe_id: nfe.id });
  return { id: nfe.id };
}
