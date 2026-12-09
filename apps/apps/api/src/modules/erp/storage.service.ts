import { CreateBucketCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, Logger } from '@nestjs/common';
import type { Readable } from 'node:stream';

@Injectable()
export class StorageService {
  private readonly log = new Logger(StorageService.name);
  private readonly bucket = process.env.S3_BUCKET_NAME ?? 'app-storage';
  private ready?: Promise<void>;
  private readonly s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION ?? 'us-east-1',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '', secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '' },
  });

  private ensureBucket(): Promise<void> {
    this.ready ??= this.s3.send(new HeadBucketCommand({ Bucket: this.bucket })).then(() => undefined).catch(async () => {
      await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
      this.log.log(`Bucket criado: ${this.bucket}`);
    });
    return this.ready;
  }

  async put(key: string, body: Buffer | string, contentType = 'application/octet-stream') {
    await this.ensureBucket();
    await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }

  async getBuffer(key: string): Promise<Buffer> {
    await this.ensureBucket();
    const r = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }

  async getStream(key: string): Promise<{ stream: Readable; contentType?: string; length?: number }> {
    await this.ensureBucket();
    const r = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return { stream: r.Body as Readable, contentType: r.ContentType, length: r.ContentLength };
  }
}
