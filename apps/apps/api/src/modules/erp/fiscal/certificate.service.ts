import { BadRequestException, forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import * as forge from 'node-forge';
import { DataSource } from 'typeorm';
import { decryptBuffer, encryptBuffer } from '@repo/shared';
import { ErpService } from '../erp.service';
import { StorageService } from '../storage.service';

export interface CertInfo { titular: string; cnpj: string | null; validade: string; pem: { key: string; cert: string } }

/** Lê um A1 (.pfx/.p12) e extrai chave/certificado. Nada aqui é gravado em claro. */
export function parsePfx(pfx: Buffer, senha: string): CertInfo {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(forge.util.createBuffer(pfx.toString('binary'))), senha);
  } catch {
    throw new BadRequestException('Não foi possível abrir o certificado: arquivo inválido ou senha incorreta');
  }
  const keyBag = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag]?.[0]
    ?? p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag]?.[0];
  const certs = (p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? []).map((b) => b.cert!).filter(Boolean);
  if (!keyBag?.key || !certs.length) throw new BadRequestException('Certificado sem chave privada');
  const leaf = certs.find((c) => (c.publicKey as forge.pki.rsa.PublicKey).n?.toString(16) === (keyBag.key as forge.pki.rsa.PrivateKey).n?.toString(16)) ?? certs[0];
  const cn = String(leaf.subject.getField('CN')?.value ?? '');
  const cnpj = cn.match(/:(\d{14})$/)?.[1] ?? null;
  return {
    titular: cn.replace(/:\d{11,14}$/, ''), cnpj, validade: leaf.validity.notAfter.toISOString().slice(0, 10),
    pem: { key: forge.pki.privateKeyToPem(keyBag.key as forge.pki.PrivateKey), cert: forge.pki.certificateToPem(leaf) },
  };
}

@Injectable()
export class CertificateService {
  constructor(@InjectDataSource() private readonly ds: DataSource, private readonly storage: StorageService, @Inject(forwardRef(() => ErpService)) private readonly erp: ErpService) {}

  static keyFor = (tenantId: string) => `tenants/${tenantId}/fiscal/certificado.enc`;

  async save(tenantId: string, userId: string | null, pfx: Buffer, senha: string, nome: string) {
    const info = parsePfx(pfx, senha);
    if (info.validade < new Date().toISOString().slice(0, 10)) throw new BadRequestException(`Certificado vencido em ${info.validade}`);
    const blob = encryptBuffer(Buffer.from(JSON.stringify({ pfx: pfx.toString('base64'), senha })));
    await this.storage.put(CertificateService.keyFor(tenantId), blob);
    await this.erp.tx(tenantId, userId, async (c) => {
      const [row] = await c.em.query(`SELECT id FROM erp_records WHERE tenant_id=$1 AND resource='config-fiscal' AND deleted_at IS NULL LIMIT 1`, [tenantId]);
      const patch = { cert_nome: nome, cert_validade: info.validade, cert_titular: info.titular, cert_cnpj: info.cnpj ?? undefined };
      if (row) await this.erp.patchData(c, 'config-fiscal', row.id, patch);
      else await this.erp.createIn(c, 'config-fiscal', { ambiente: '2', serie: 1, proximo_numero: 1, ...patch }, { skipValidate: true });
      await this.erp.audit(c, 'config-fiscal', row?.id ?? null, 'certificate', `Certificado A1 de ${info.titular} (válido até ${info.validade})`);
    });
    return { titular: info.titular, cnpj: info.cnpj, validade: info.validade };
  }

  async load(tenantId: string): Promise<CertInfo> {
    let blob: Buffer;
    try { blob = await this.storage.getBuffer(CertificateService.keyFor(tenantId)); } catch { throw new BadRequestException('Certificado A1 não cadastrado (Fiscal › Configurações NF-e)'); }
    const { pfx, senha } = JSON.parse(decryptBuffer(blob).toString()) as { pfx: string; senha: string };
    return parsePfx(Buffer.from(pfx, 'base64'), senha);
  }
}
