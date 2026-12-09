import { request } from 'node:https';
import * as forge from 'node-forge';
import { decryptBuffer } from '@repo/shared';
import { api, getObject, pool, putObject } from './infra';
import { xml } from './tasks';

/**
 * Transmissão à SEFAZ (NF-e 4.00, SOAP 1.2, mTLS com A1).
 * ATENÇÃO: URLs/comportamentos NÃO validados contra a SEFAZ (decisão: validar fiscal depois).
 */
const H = {
  SVRS: { aut: 'https://nfe-homologacao.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx', evt: 'https://nfe-homologacao.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx' },
  SP: { aut: 'https://homologacao.nfe.fazenda.sp.gov.br/ws/nfeautorizacao4.asmx', evt: 'https://homologacao.nfe.fazenda.sp.gov.br/ws/nferecepcaoevento4.asmx' },
  MG: { aut: 'https://hnfe.fazenda.mg.gov.br/nfe2/services/NFeAutorizacao4', evt: 'https://hnfe.fazenda.mg.gov.br/nfe2/services/NFeRecepcaoEvento4' },
  RS: { aut: 'https://nfe-homologacao.sefazrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx', evt: 'https://nfe-homologacao.sefazrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx' },
  PR: { aut: 'https://homologacao.nfe.sefa.pr.gov.br/nfe/NFeAutorizacao4', evt: 'https://homologacao.nfe.sefa.pr.gov.br/nfe/NFeRecepcaoEvento4' },
  SVAN: { aut: 'https://hom.sefazvirtual.fazenda.gov.br/NFeAutorizacao4/NFeAutorizacao4.asmx', evt: 'https://hom.sefazvirtual.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx' },
};
const P = {
  SVRS: { aut: 'https://nfe.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx', evt: 'https://nfe.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx' },
  SP: { aut: 'https://nfe.fazenda.sp.gov.br/ws/nfeautorizacao4.asmx', evt: 'https://nfe.fazenda.sp.gov.br/ws/nferecepcaoevento4.asmx' },
  MG: { aut: 'https://nfe.fazenda.mg.gov.br/nfe2/services/NFeAutorizacao4', evt: 'https://nfe.fazenda.mg.gov.br/nfe2/services/NFeRecepcaoEvento4' },
  RS: { aut: 'https://nfe.sefazrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx', evt: 'https://nfe.sefazrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx' },
  PR: { aut: 'https://nfe.sefa.pr.gov.br/nfe/NFeAutorizacao4', evt: 'https://nfe.sefa.pr.gov.br/nfe/NFeRecepcaoEvento4' },
  SVAN: { aut: 'https://www.sefazvirtual.fazenda.gov.br/NFeAutorizacao4/NFeAutorizacao4.asmx', evt: 'https://www.sefazvirtual.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx' },
};
const SVRS_UFS = ['AC', 'AL', 'AP', 'DF', 'ES', 'PB', 'PA', 'PI', 'RJ', 'RN', 'RO', 'RR', 'SC', 'SE', 'TO'];
const OWN = ['SP', 'MG', 'RS', 'PR'];

function endpoint(uf: string, amb: string, kind: 'aut' | 'evt') {
  const t = amb === '1' ? P : H;
  const k = OWN.includes(uf) ? (uf as 'SP') : SVRS_UFS.includes(uf) ? 'SVRS' : uf === 'MA' ? 'SVAN' : null;
  if (!k) throw Object.assign(new Error(`UF ${uf}: endpoints SEFAZ ainda não configurados`), { fatal: true });
  return t[k][kind];
}

async function loadCert(tenantId: string) {
  const blob = decryptBuffer(await getObject(`tenants/${tenantId}/fiscal/certificado.enc`));
  const { pfx, senha } = JSON.parse(blob.toString()) as { pfx: string; senha: string };
  const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(forge.util.createBuffer(Buffer.from(pfx, 'base64').toString('binary'))), senha);
  const key = (p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] ?? p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag])![0].key!;
  const certs = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag]!.map((b) => b.cert!);
  return { key: forge.pki.privateKeyToPem(key), cert: certs.map((c) => forge.pki.certificateToPem(c)).join('') };
}

function soap(url: string, ns: string, body: string, cert: { key: string; cert: string }): Promise<string> {
  const envelope = `<?xml version="1.0" encoding="utf-8"?><soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body><nfeDadosMsg xmlns="${ns}">${body}</nfeDadosMsg></soap12:Body></soap12:Envelope>`;
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = request({ hostname: u.hostname, port: u.port || 443, path: u.pathname, method: 'POST', key: cert.key, cert: cert.cert, timeout: 60000, headers: { 'Content-Type': 'application/soap+xml; charset=utf-8', 'Content-Length': Buffer.byteLength(envelope) } }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => (res.statusCode && res.statusCode < 300 ? resolve(Buffer.concat(chunks).toString()) : reject(new Error(`SEFAZ HTTP ${res.statusCode}`))));
    });
    req.on('timeout', () => req.destroy(new Error('Timeout SEFAZ')));
    req.on('error', reject);
    req.end(envelope);
  });
}

export async function transmitNfe(tenantId: string, nfeId: string, kind: 'autorizacao' | 'cancelamento') {
  const { rows } = await pool.query(`SELECT data FROM erp_records WHERE tenant_id=$1 AND id=$2 AND resource='nfe-emitidas' AND deleted_at IS NULL`, [tenantId, nfeId]);
  const d = rows[0]?.data;
  if (!d) throw Object.assign(new Error('NF-e não encontrada'), { fatal: true });
  const cert = await loadCert(tenantId);
  if (kind === 'autorizacao') {
    if (d.status !== 'processando') return;
    const signed = (await getObject(d.xml_key)).toString();
    const res = xml.parse(await soap(endpoint(d.uf, d.ambiente, 'aut'), 'http://www.portalfiscal.inf.br/nfe/wsdl/NFeAutorizacao4',
      `<enviNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><idLote>1</idLote><indSinc>1</indSinc>${signed}</enviNFe>`, cert));
    const ret = res?.Envelope?.Body?.nfeResultMsg?.retEnviNFe ?? res?.Envelope?.Body?.retEnviNFe;
    const prot = ret?.protNFe?.infProt;
    const cStat = String(prot?.cStat ?? ret?.cStat ?? '');
    if (!cStat) throw new Error('Resposta da SEFAZ não reconhecida');
    if (cStat === '100') {
      const procKey = `tenants/${tenantId}/nfe/${d.chave}-proc.xml`;
      const protXml = `<protNFe versao="4.00"><infProt><tpAmb>${prot.tpAmb}</tpAmb><verAplic>${prot.verAplic}</verAplic><chNFe>${prot.chNFe}</chNFe><dhRecbto>${prot.dhRecbto}</dhRecbto><nProt>${prot.nProt}</nProt><digVal>${prot.digVal}</digVal><cStat>100</cStat><xMotivo>${prot.xMotivo}</xMotivo></infProt></protNFe>`;
      await putObject(procKey, `<?xml version="1.0" encoding="UTF-8"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">${signed}${protXml}</nfeProc>`, 'application/xml');
      await api(`nfe/${tenantId}/${nfeId}/result`, { kind, ok: true, cStat, protocolo: String(prot.nProt), xml_key: procKey, motivo: String(prot.xMotivo), etapa: 'sefaz' });
    } else if (['103', '105'].includes(cStat)) {
      throw new Error(`SEFAZ ainda processando (${cStat})`); // retry
    } else {
      await api(`nfe/${tenantId}/${nfeId}/result`, { kind, ok: false, cStat, motivo: String(prot?.xMotivo ?? ret?.xMotivo ?? ''), etapa: 'sefaz' });
    }
    return;
  }
  // cancelamento
  const ev = (await getObject(d.cancel_xml_key)).toString();
  const res = xml.parse(await soap(endpoint(d.uf, d.ambiente, 'evt'), 'http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4', ev, cert));
  const ret = res?.Envelope?.Body?.nfeResultMsg?.retEnvEvento ?? res?.Envelope?.Body?.retEnvEvento;
  const inf = ret?.retEvento?.infEvento;
  const cStat = String(inf?.cStat ?? ret?.cStat ?? '');
  if (!cStat) throw new Error('Resposta da SEFAZ não reconhecida');
  await api(`nfe/${tenantId}/${nfeId}/result`, { kind, ok: ['135', '155'].includes(cStat), cStat, protocolo: inf?.nProt ? String(inf.nProt) : undefined, motivo: String(inf?.xMotivo ?? ret?.xMotivo ?? ''), etapa: 'evento' });
}
