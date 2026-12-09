import { gzipSync } from 'node:zlib';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { XMLParser } from 'fast-xml-parser';
import { api, pool } from './infra';

/** Backup lógico da empresa: todos os registros (JSON gzip). Não inclui certificado nem credenciais. */
export async function buildBackup(tenantId: string) {
  const data: Record<string, unknown> = { version: 1, generated_at: new Date().toISOString(), tenant_id: tenantId };
  const rec = await pool.query(`SELECT id, resource, code, data, created_at, updated_at, deleted_at FROM erp_records WHERE tenant_id=$1 ORDER BY resource, created_at`, [tenantId]);
  data.records = rec.rows;
  data.sequences = (await pool.query(`SELECT * FROM erp_sequences WHERE tenant_id=$1`, [tenantId])).rows;
  data.audit = (await pool.query(`SELECT * FROM erp_audit_log WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 20000`, [tenantId])).rows;
  const sensitive = new Set(['integ-lojas']);
  data.records = (data.records as any[]).map((r) => (sensitive.has(r.resource) ? { ...r, data: { ...r.data, credenciais: undefined } } : r));
  return { body: gzipSync(Buffer.from(JSON.stringify(data))), count: rec.rowCount ?? 0 };
}

const brl = (n: unknown) => Number(n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Etiquetas com QR (SKU/GTIN). "pequena": 50x30 mm uma por página; "gondola": grade A4 3x8. */
export async function buildLabels(tenantId: string, itens: { produto_id: string; copias: number }[], modelo: 'gondola' | 'pequena'): Promise<Buffer> {
  const { rows } = await pool.query(`SELECT id::text id, data FROM erp_records WHERE tenant_id=$1 AND resource='produtos' AND id = ANY($2::uuid[]) AND deleted_at IS NULL`, [tenantId, itens.map((i) => i.produto_id)]);
  const byId = new Map<string, Record<string, any>>(rows.map((r) => [r.id as string, r.data as Record<string, any>]));
  const labels = itens.flatMap((i) => (byId.has(i.produto_id) ? Array.from({ length: i.copias }, () => byId.get(i.produto_id)) : []));
  const small = modelo === 'pequena';
  const mm = (v: number) => (v * 72) / 25.4;
  const doc = new PDFDocument(small ? { size: [mm(50), mm(30)], margin: 0, autoFirstPage: false } : { size: 'A4', margin: 0, autoFirstPage: false });
  const chunks: Buffer[] = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on('end', () => res(Buffer.concat(chunks))));
  const cols = 3, rowsPerPage = 8, w = mm(70), h = mm(37.1);
  const qrCache = new Map<string, Buffer>();
  for (let n = 0; n < labels.length; n++) {
    const p = labels[n];
    if (small || n % (cols * rowsPerPage) === 0) doc.addPage();
    const pos = small ? 0 : n % (cols * rowsPerPage);
    const x = small ? 0 : (pos % cols) * w, y = small ? 0 : Math.floor(pos / cols) * h;
    const lw = small ? mm(50) : w, lh = small ? mm(30) : h, pad = mm(2);
    const code = String(p.gtin || p.sku || '');
    if (code && !qrCache.has(code)) qrCache.set(code, await QRCode.toBuffer(code, { margin: 0, width: 200 }));
    const q = mm(small ? 14 : 18);
    doc.fontSize(small ? 7 : 9).font('Helvetica').text(String(p.nome ?? ''), x + pad, y + pad, { width: lw - q - pad * 3, height: lh * 0.45, ellipsis: true });
    doc.fontSize(small ? 11 : 14).font('Helvetica-Bold').text(brl(p.preco_venda), x + pad, y + lh - pad - (small ? 14 : 18), { width: lw - q - pad * 3 });
    if (code) { doc.image(qrCache.get(code)!, x + lw - q - pad, y + pad, { width: q }); doc.fontSize(6).font('Helvetica').text(code, x + lw - q - pad, y + pad + q + 1, { width: q, align: 'center' }); }
    if (!small) doc.rect(x + 1, y + 1, w - 2, h - 2).lineWidth(0.25).dash(2, { space: 2 }).stroke().undash();
  }
  if (!labels.length) doc.addPage().text('Nenhuma etiqueta');
  doc.end();
  return done;
}

/** Lê OFX 1.x (SGML) ou 2.x (XML). Valor decimal com ponto ou vírgula. */
export function parseOfx(text: string): { data: string; descricao: string; valor: number; fitid: string }[] {
  const out: { data: string; descricao: string; valor: number; fitid: string }[] = [];
  const blocks = text.match(/<STMTTRN>[\s\S]*?(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>))/gi) ?? [];
  const tag = (b: string, t: string) => b.match(new RegExp(`<${t}>([^<\\r\\n]*)`, 'i'))?.[1]?.trim() ?? '';
  for (const b of blocks) {
    const dt = tag(b, 'DTPOSTED').replace(/\D/g, '').slice(0, 8);
    const amt = tag(b, 'TRNAMT').replace(/\s/g, '');
    const valor = Number(amt.includes(',') ? amt.replace(/\./g, '').replace(',', '.') : amt);
    const fitid = tag(b, 'FITID');
    if (dt.length !== 8 || !Number.isFinite(valor) || !fitid) continue;
    out.push({ data: `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}`, descricao: tag(b, 'MEMO') || tag(b, 'NAME'), valor, fitid });
  }
  return out;
}

export async function importOfx(tenantId: string, contaId: string, text: string) {
  const itens = parseOfx(text);
  if (!itens.length) throw new Error('Nenhuma transação encontrada no arquivo OFX');
  return api<{ created: number; skipped: number }>(`ofx/${tenantId}`, { conta_id: contaId, itens });
}

export const xml = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true, parseTagValue: false });
