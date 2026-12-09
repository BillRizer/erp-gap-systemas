/** Montagem da NF-e modelo 55, leiaute 4.00. Valores monetários em string com 2 casas. */
export const UF_CODE: Record<string, string> = {
  RO: '11', AC: '12', AM: '13', RR: '14', PA: '15', AP: '16', TO: '17', MA: '21', PI: '22', CE: '23', RN: '24', PB: '25', PE: '26', AL: '27', SE: '28', BA: '29',
  MG: '31', ES: '32', RJ: '33', SP: '35', PR: '41', SC: '42', RS: '43', MS: '50', MT: '51', GO: '52', DF: '53',
};

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const money = (n: number) => (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2);
const qty = (n: number) => (Math.round((n + Number.EPSILON) * 10000) / 10000).toFixed(4);
const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '');
const tag = (name: string, v: unknown) => `<${name}>${esc(v)}</${name}>`;

/** DV da chave de acesso (módulo 11, pesos 2..9 da direita para a esquerda). */
export function chaveDV(base43: string): number {
  let peso = 2, soma = 0;
  for (let i = base43.length - 1; i >= 0; i--) { soma += Number(base43[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
  const r = soma % 11;
  return r < 2 ? 0 : 11 - r;
}

export function montarChave(o: { cUF: string; emissao: Date; cnpj: string; serie: number; numero: number; cNF: string }): string {
  const aamm = `${String(o.emissao.getFullYear()).slice(2)}${String(o.emissao.getMonth() + 1).padStart(2, '0')}`;
  const base = `${o.cUF}${aamm}${digits(o.cnpj).padStart(14, '0')}55${String(o.serie).padStart(3, '0')}${String(o.numero).padStart(9, '0')}1${o.cNF}`;
  return base + chaveDV(base);
}

export interface Endereco { logradouro: string; numero: string; complemento?: string; bairro: string; cidade: string; uf: string; cep: string; codigo_ibge: string; telefone?: string }
export interface NfeItem {
  produto: { id: string; sku?: string; nome: string; gtin?: string; ncm: string; cest?: string; origem: string; unidade: string };
  quantidade: number; preco_unitario: number; desconto: number; total: number; cfop: string;
  trib: { cst_icms: string; aliq_icms: number; red_bc_icms: number; cst_pis: string; aliq_pis: number; cst_cofins: string; aliq_cofins: number };
}
export interface NfeInput {
  ambiente: '1' | '2'; serie: number; numero: number; emissao: Date; natOp: string; finalidade: string; tpNF: '0' | '1';
  emitente: { cnpj: string; razao: string; fantasia?: string; ie: string; crt: string; end: Endereco };
  destinatario: { doc: string; nome: string; ie?: string; indIE: string; email?: string; end: Endereco };
  itens: NfeItem[]; frete: number; desconto: number; modFrete: string; tPag: string; infCpl?: string;
}

const endereco = (tagName: string, e: Endereco) =>
  `<${tagName}>${tag('xLgr', e.logradouro)}${tag('nro', e.numero || 'S/N')}${e.complemento ? tag('xCpl', e.complemento) : ''}${tag('xBairro', e.bairro)}${tag('cMun', e.codigo_ibge)}${tag('xMun', e.cidade)}${tag('UF', e.uf)}${tag('CEP', digits(e.cep))}${tag('cPais', '1058')}${tag('xPais', 'Brasil')}${e.telefone ? tag('fone', digits(e.telefone)) : ''}</${tagName}>`;

function icms(i: NfeItem, simples: boolean) {
  const t = i.trib, bc = i.total * (1 - t.red_bc_icms / 100);
  if (simples) {
    if (t.cst_icms === '101') return `<ICMS><ICMSSN101>${tag('orig', i.produto.origem)}${tag('CSOSN', '101')}${tag('pCredSN', money(t.aliq_icms))}${tag('vCredICMSSN', money((i.total * t.aliq_icms) / 100))}</ICMSSN101></ICMS>`;
    if (['102', '103', '300', '400'].includes(t.cst_icms)) return `<ICMS><ICMSSN102>${tag('orig', i.produto.origem)}${tag('CSOSN', t.cst_icms)}</ICMSSN102></ICMS>`;
    return `<ICMS><ICMSSN500>${tag('orig', i.produto.origem)}${tag('CSOSN', '500')}</ICMSSN500></ICMS>`;
  }
  if (t.cst_icms === '00') return `<ICMS><ICMS00>${tag('orig', i.produto.origem)}${tag('CST', '00')}${tag('modBC', '3')}${tag('vBC', money(i.total))}${tag('pICMS', money(t.aliq_icms))}${tag('vICMS', money((i.total * t.aliq_icms) / 100))}</ICMS00></ICMS>`;
  if (t.cst_icms === '20') return `<ICMS><ICMS20>${tag('orig', i.produto.origem)}${tag('CST', '20')}${tag('modBC', '3')}${tag('pRedBC', money(t.red_bc_icms))}${tag('vBC', money(bc))}${tag('pICMS', money(t.aliq_icms))}${tag('vICMS', money((bc * t.aliq_icms) / 100))}</ICMS20></ICMS>`;
  if (['40', '41', '50'].includes(t.cst_icms)) return `<ICMS><ICMS40>${tag('orig', i.produto.origem)}${tag('CST', t.cst_icms)}</ICMS40></ICMS>`;
  return `<ICMS><ICMS90>${tag('orig', i.produto.origem)}${tag('CST', '90')}${tag('modBC', '3')}${tag('vBC', money(bc))}${tag('pICMS', money(t.aliq_icms))}${tag('vICMS', money((bc * t.aliq_icms) / 100))}</ICMS90></ICMS>`;
}

const pisCofins = (i: NfeItem) => {
  const nt = (c: string) => ['04', '05', '06', '07', '08', '09'].includes(c);
  const blk = (name: 'PIS' | 'COFINS', cst: string, aliq: number) => {
    const p = name === 'PIS' ? 'p' : 'p', v = name === 'PIS' ? 'vPIS' : 'vCOFINS';
    const inner = nt(cst) ? `<${name}NT>${tag('CST', cst)}</${name}NT>`
      : cst === '01' || cst === '02' ? `<${name}Aliq>${tag('CST', cst)}${tag('vBC', money(i.total))}${tag(`${p}${name}`, money(aliq))}${tag(v, money((i.total * aliq) / 100))}</${name}Aliq>`
      : `<${name}Outr>${tag('CST', cst)}${tag('vBC', money(i.total))}${tag(`${p}${name}`, money(aliq))}${tag(v, money((i.total * aliq) / 100))}</${name}Outr>`;
    return `<${name}>${inner}</${name}>`;
  };
  return blk('PIS', i.trib.cst_pis, i.trib.aliq_pis) + blk('COFINS', i.trib.cst_cofins, i.trib.aliq_cofins);
};

export function montarNfe(o: NfeInput): { xml: string; chave: string; totais: { vProd: number; vICMS: number; vNF: number } } {
  const simples = ['1', '2'].includes(o.emitente.crt);
  const cUF = UF_CODE[o.emitente.end.uf];
  const cNF = String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
  const chave = montarChave({ cUF, emissao: o.emissao, cnpj: o.emitente.cnpj, serie: o.serie, numero: o.numero, cNF });
  const dh = o.emissao.toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(' ', 'T') + '-03:00';
  const idDest = o.destinatario.end.uf === o.emitente.end.uf ? '1' : '2';
  const homolog = o.ambiente === '2';
  let vProd = 0, vICMS = 0, vDescItens = 0;
  const dets = o.itens.map((i, n) => {
    const bruto = i.quantidade * i.preco_unitario;
    vProd += bruto; vDescItens += i.desconto;
    if (!simples) vICMS += (i.total * (1 - i.trib.red_bc_icms / 100) * i.trib.aliq_icms) / 100;
    const gtin = i.produto.gtin && /^\d{8,14}$/.test(i.produto.gtin) ? i.produto.gtin : 'SEM GTIN';
    return `<det nItem="${n + 1}"><prod>${tag('cProd', i.produto.sku || i.produto.id.slice(0, 8))}${tag('cEAN', gtin)}${tag('xProd', n === 0 && homolog ? 'NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL' : i.produto.nome)}${tag('NCM', digits(i.produto.ncm))}${i.produto.cest ? tag('CEST', digits(i.produto.cest)) : ''}${tag('CFOP', i.cfop)}${tag('uCom', i.produto.unidade)}${tag('qCom', qty(i.quantidade))}${tag('vUnCom', i.preco_unitario.toFixed(10))}${tag('vProd', money(bruto))}${tag('cEANTrib', gtin)}${tag('uTrib', i.produto.unidade)}${tag('qTrib', qty(i.quantidade))}${tag('vUnTrib', i.preco_unitario.toFixed(10))}${i.desconto > 0 ? tag('vDesc', money(i.desconto)) : ''}${tag('indTot', '1')}</prod><imposto>${icms(i, simples)}${pisCofins(i)}</imposto></det>`;
  });
  const vDesc = vDescItens + o.desconto;
  const vNF = vProd - vDesc + o.frete;
  const vPIS = o.itens.reduce((a, i) => a + (i.total * i.trib.aliq_pis) / 100, 0);
  const vCOFINS = o.itens.reduce((a, i) => a + (i.total * i.trib.aliq_cofins) / 100, 0);
  const destDoc = digits(o.destinatario.doc);
  const xml =
    `<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe versao="4.00" Id="NFe${chave}">` +
    `<ide>${tag('cUF', cUF)}${tag('cNF', chave.slice(35, 43))}${tag('natOp', o.natOp)}${tag('mod', '55')}${tag('serie', o.serie)}${tag('nNF', o.numero)}${tag('dhEmi', dh)}${tag('tpNF', o.tpNF)}${tag('idDest', idDest)}${tag('cMunFG', o.emitente.end.codigo_ibge)}${tag('tpImp', '1')}${tag('tpEmis', '1')}${tag('cDV', chave.slice(43))}${tag('tpAmb', o.ambiente)}${tag('finNFe', o.finalidade)}${tag('indFinal', destDoc.length === 11 ? '1' : '0')}${tag('indPres', '9')}${tag('procEmi', '0')}${tag('verProc', 'GAP-ERP 1.0')}</ide>` +
    `<emit>${tag('CNPJ', digits(o.emitente.cnpj))}${tag('xNome', o.emitente.razao)}${o.emitente.fantasia ? tag('xFant', o.emitente.fantasia) : ''}${endereco('enderEmit', o.emitente.end)}${tag('IE', digits(o.emitente.ie))}${tag('CRT', o.emitente.crt)}</emit>` +
    `<dest>${destDoc.length === 14 ? tag('CNPJ', destDoc) : tag('CPF', destDoc)}${tag('xNome', homolog ? 'NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL' : o.destinatario.nome)}${endereco('enderDest', o.destinatario.end)}${tag('indIEDest', o.destinatario.indIE)}${o.destinatario.indIE === '1' && o.destinatario.ie ? tag('IE', digits(o.destinatario.ie)) : ''}${o.destinatario.email ? tag('email', o.destinatario.email) : ''}</dest>` +
    dets.join('') +
    `<total><ICMSTot>${tag('vBC', money(simples ? 0 : o.itens.reduce((a, i) => a + i.total * (1 - i.trib.red_bc_icms / 100), 0)))}${tag('vICMS', money(vICMS))}${tag('vICMSDeson', '0.00')}${tag('vFCP', '0.00')}${tag('vBCST', '0.00')}${tag('vST', '0.00')}${tag('vFCPST', '0.00')}${tag('vFCPSTRet', '0.00')}${tag('vProd', money(vProd))}${tag('vFrete', money(o.frete))}${tag('vSeg', '0.00')}${tag('vDesc', money(vDesc))}${tag('vII', '0.00')}${tag('vIPI', '0.00')}${tag('vIPIDevol', '0.00')}${tag('vPIS', money(vPIS))}${tag('vCOFINS', money(vCOFINS))}${tag('vOutro', '0.00')}${tag('vNF', money(vNF))}</ICMSTot></total>` +
    `<transp>${tag('modFrete', o.modFrete)}</transp>` +
    `<pag><detPag>${tag('tPag', o.tPag)}${tag('vPag', money(o.tPag === '90' ? 0 : vNF))}</detPag></pag>` +
    `<infAdic>${o.infCpl ? tag('infCpl', o.infCpl) : ''}</infAdic></infNFe></NFe>`;
  return { xml, chave, totais: { vProd, vICMS, vNF } };
}

/** Evento de cancelamento (110111). */
export function montarEventoCancelamento(o: { cUF: string; ambiente: string; cnpj: string; chave: string; protocolo: string; justificativa: string; seq?: number; agora?: Date }): { xml: string; id: string } {
  const seq = o.seq ?? 1;
  const id = `ID110111${o.chave}${String(seq).padStart(2, '0')}`;
  const dh = (o.agora ?? new Date()).toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(' ', 'T') + '-03:00';
  const xml = `<envEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">${tag('idLote', '1')}<evento versao="1.00"><infEvento Id="${id}">${tag('cOrgao', o.cUF)}${tag('tpAmb', o.ambiente)}${tag('CNPJ', digits(o.cnpj))}${tag('chNFe', o.chave)}${tag('dhEvento', dh)}${tag('tpEvento', '110111')}${tag('nSeqEvento', seq)}${tag('verEvento', '1.00')}<detEvento versao="1.00">${tag('descEvento', 'Cancelamento')}${tag('nProt', o.protocolo)}${tag('xJust', o.justificativa)}</detEvento></infEvento></evento></envEvento>`;
  return { xml, id };
}
