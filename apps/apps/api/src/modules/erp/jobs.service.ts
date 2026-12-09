import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { DataSource } from 'typeorm';
import { ERP_QUEUE_NAME, type ErpJobName } from '@repo/shared';

@Injectable()
export class JobsService {
  constructor(@InjectDataSource() private readonly ds: DataSource, @InjectQueue(ERP_QUEUE_NAME) private readonly queue: Queue) {}

  /** Registra o job (acompanhamento na UI) e enfileira para o worker. */
  async enqueue(tenantId: string, userId: string | null, type: ErpJobName, title: string, params: Record<string, unknown> = {}, opts: { delay?: number } = {}) {
    const [row] = await this.ds.query(
      `INSERT INTO erp_jobs (tenant_id,type,title,params,created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [tenantId, type, title, JSON.stringify(params), userId],
    );
    await this.queue.add(type, { jobId: row.id, tenantId, ...params }, { delay: opts.delay, attempts: 5, backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: { age: 86400 }, removeOnFail: { age: 604800 } });
    return { id: row.id as string };
  }

  list(tenantId: string, type?: string) {
    return this.ds.query(
      `SELECT id,type,title,status,result_name,error,created_at,finished_at FROM erp_jobs WHERE tenant_id=$1 ${type ? 'AND type=$2' : ''} ORDER BY created_at DESC LIMIT 50`,
      type ? [tenantId, type] : [tenantId],
    );
  }

  async get(tenantId: string, id: string) {
    const [j] = await this.ds.query(`SELECT * FROM erp_jobs WHERE tenant_id=$1 AND id=$2`, [tenantId, id]);
    if (!j) throw new NotFoundException('Job não encontrado');
    return j as { id: string; status: string; result_key: string | null; result_name: string | null; type: string };
  }
}
