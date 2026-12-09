import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const key = (): Buffer => {
  const k = process.env.CERT_ENC_KEY;
  if (!k) throw new Error('CERT_ENC_KEY não configurada');
  const b = Buffer.from(k, 'base64');
  if (b.length !== 32) throw new Error('CERT_ENC_KEY deve ter 32 bytes (base64)');
  return b;
};

/** AES-256-GCM: [iv(12) | tag(16) | dados]. Usado para certificados A1 e credenciais de integração. */
export function encryptBuffer(plain: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]);
}

export function decryptBuffer(blob: Buffer): Buffer {
  const iv = blob.subarray(0, 12);
  const tag = blob.subarray(12, 28);
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(blob.subarray(28)), d.final()]);
}

export const encryptJson = (o: unknown) => encryptBuffer(Buffer.from(JSON.stringify(o))).toString('base64');
export const decryptJson = <T = unknown>(s: string): T => JSON.parse(decryptBuffer(Buffer.from(s, 'base64')).toString()) as T;
