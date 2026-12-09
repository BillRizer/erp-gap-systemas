import { describe, expect, it } from 'vitest';
import * as forge from 'node-forge';
import { assinar } from './nfe.service';
import { chaveDV, montarChave, montarNfe, type NfeInput } from './nfe-xml';
import { parsePfx } from './certificate.service';

const end = { logradouro: 'Rua A', numero: '10', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP', cep: '01001000', codigo_ibge: '3550308' };
const input = (crt = '1'): NfeInput => ({
  ambiente: '2', serie: 1, numero: 123, emissao: new Date('2026-12-05T15:00:00Z'), natOp: 'Venda', finalidade: '1', tpNF: '1',
  emitente: { cnpj: '11222333000181', razao: 'Empresa Teste', ie: '123456789', crt, end },
  destinatario: { doc: '52998224725', nome: 'Cliente', indIE: '9', end: { ...end, uf: 'RJ', codigo_ibge: '3304557' } },
  itens: [{ produto: { id: 'abc12345-x', sku: 'P1', nome: 'Produto 1', ncm: '12345678', origem: '0', unidade: 'UN' }, quantidade: 2, preco_unitario: 10, desconto: 0, total: 20, cfop: '6102',
    trib: { cst_icms: crt === '1' ? '102' : '00', aliq_icms: 12, red_bc_icms: 0, cst_pis: '01', aliq_pis: 1.65, cst_cofins: '01', aliq_cofins: 7.6 } }],
  frete: 5, desconto: 0, modFrete: '9', tPag: '01',
});

describe('NF-e', () => {
  it('DV da chave (módulo 11)', () => {
    // exemplo clássico do manual: 4399 1200 ... validado por cálculo independente
    const base = '351212' + '11222333000181' + '55' + '001' + '000000123' + '1' + '12345678';
    expect(base).toHaveLength(43);
    let soma = 0, peso = 2;
    for (let i = 42; i >= 0; i--) { soma += Number(base[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
    const r = soma % 11;
    expect(chaveDV(base)).toBe(r < 2 ? 0 : 11 - r);
  });

  it('chave tem 44 dígitos e DV consistente', () => {
    const k = montarChave({ cUF: '35', emissao: new Date(2026, 11, 5), cnpj: '11.222.333/0001-81', serie: 1, numero: 123, cNF: '00000042' });
    expect(k).toMatch(/^\d{44}$/);
    expect(Number(k[43])).toBe(chaveDV(k.slice(0, 43)));
    expect(k.slice(0, 6)).toBe('352612');
  });

  it('totais e tags do Simples (CSOSN 102) e do regime normal (CST 00)', () => {
    const s = montarNfe(input('1'));
    expect(s.totais.vNF).toBe(25); // 20 + frete 5
    expect(s.xml).toContain('<CSOSN>102</CSOSN>');
    expect(s.xml).toContain('<vICMS>0.00</vICMS>');
    expect(s.xml).toContain('HOMOLOGACAO');
    const n = montarNfe(input('3'));
    expect(n.xml).toContain('<CST>00</CST>');
    expect(n.totais.vICMS).toBeCloseTo(2.4, 2);
    expect(n.xml).toContain('<idDest>2</idDest>');
    expect(n.xml).toContain('<CPF>52998224725</CPF>');
  });

  it('assina com A1 e o certificado é lido do PFX', () => {
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey; cert.serialNumber = '01';
    cert.validity.notBefore = new Date(Date.now() - 86400000); cert.validity.notAfter = new Date(Date.now() + 365 * 86400000);
    const attrs = [{ name: 'commonName', value: 'EMPRESA TESTE:11222333000181' }];
    cert.setSubject(attrs); cert.setIssuer(attrs); cert.sign(keys.privateKey, forge.md.sha256.create());
    const p12 = forge.asn1.toDer(forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], 'segredo', { algorithm: '3des' })).getBytes();
    const pfx = Buffer.from(p12, 'binary');
    expect(() => parsePfx(pfx, 'errada')).toThrow(/senha/i);
    const info = parsePfx(pfx, 'segredo');
    expect(info.cnpj).toBe('11222333000181');
    const { xml, chave } = montarNfe(input());
    const signed = assinar(xml, `//*[@Id='$ID']`, `NFe${chave}`, info.pem, `//*[local-name(.)='infNFe']`);
    expect(signed).toContain('<Signature');
    expect(signed).toContain(`URI="#NFe${chave}"`);
    expect(signed.indexOf('</infNFe>')).toBeLessThan(signed.indexOf('<Signature'));
  }, 30000);
});
