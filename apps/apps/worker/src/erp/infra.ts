import { CreateBucketCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Pool } from 'pg';

export const pool = new Pool({
  host: process.env.POSTGRES_HOST, port: Number(process.env.POSTGRES_PORT ?? 5432), user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD, database: process.env.POSTGRES_DB, max: 4,
});

const bucket = process.env.S3_BUCKET_NAME ?? 'app-storage';
const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT, region: process.env.S3_REGION ?? 'us-east-1', forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '', secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '' },
});
let ready: Promise<void> | undefined;
const ensure = () => (ready ??= s3.send(new HeadBucketCommand({ Bucket: bucket })).then(() => undefined).catch(async () => { await s3.send(new CreateBucketCommand({ Bucket: bucket })); }));

export async function putObject(key: string, body: Buffer | string, contentType: string) {
  await ensure();
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
}
export async function getObject(key: string): Promise<Buffer> {
  await ensure();
  const r = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  return Buffer.from(await r.Body!.transformToByteArray());
}

/** Chamada interna à API (regras de negócio ficam lá). */
export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`${process.env.INTERNAL_API_URL ?? 'http://api:3001'}/internal/${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-internal-key': process.env.INTERNAL_API_KEY ?? '' }, body: JSON.stringify(body ?? {}),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`API ${r.status}: ${t.slice(0, 300)}`);
  return JSON.parse(t) as T;
}

export async function setJob(jobId: string | undefined, patch: { status: 'running' | 'done' | 'failed'; result_key?: string; result_name?: string; error?: string }) {
  if (!jobId) return;
  await pool.query(
    `UPDATE erp_jobs SET status=$2::varchar, result_key=COALESCE($3,result_key), result_name=COALESCE($4,result_name), error=$5, finished_at=CASE WHEN $2::varchar IN ('done','failed') THEN now() ELSE finished_at END WHERE id=$1`,
    [jobId, patch.status, patch.result_key ?? null, patch.result_name ?? null, patch.error ?? null],
  );
}
