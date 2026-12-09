import { InjectQueue, OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { ERP_QUEUE_NAME, ErpJob, REPORTS, type ErpJobPayload } from '@repo/shared';
import { api, getObject, putObject, setJob } from './infra';
import { transmitNfe } from './nfe-transmit';
import { buildReport } from './reports';
import { buildBackup, buildLabels, importOfx } from './tasks';

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

@Processor(ERP_QUEUE_NAME, { concurrency: 3 })
export class ErpProcessor extends WorkerHost implements OnModuleInit {
  private readonly log = new Logger(ErpProcessor.name);
  constructor(@InjectQueue(ERP_QUEUE_NAME) private readonly queue: Queue) { super(); }

  /** Agendamentos recorrentes (idempotentes: upsert pelo id). */
  async onModuleInit() {
    await this.queue.upsertJobScheduler('contracts-bill-daily', { pattern: '0 6 * * *' }, { name: ErpJob.ContractsBill, data: {} });
  }

  async process(job: Job<ErpJobPayload & Record<string, any>>): Promise<unknown> {
    const { jobId, tenantId } = job.data;
    await setJob(jobId, { status: 'running' });
    try {
      let out: { key: string; name: string } | undefined;
      switch (job.name) {
        case ErpJob.ContractsBill: {
          const r = await api('contracts/bill');
          this.log.log(`Cobrança de contratos: ${JSON.stringify(r)}`);
          return r;
        }
        case ErpJob.Report: {
          const title = REPORTS.find((r) => r.key === job.data.key)?.title ?? job.data.key;
          const f = await buildReport(tenantId!, job.data.key, { from: job.data.from, to: job.data.to, deposito_id: job.data.deposito_id, formato: job.data.formato }, title);
          out = { key: `tenants/${tenantId}/reports/${jobId}.${f.ext}`, name: `${job.data.key}-${stamp()}.${f.ext}` };
          await putObject(out.key, f.body, f.contentType);
          break;
        }
        case ErpJob.Backup: {
          const b = await buildBackup(tenantId!);
          out = { key: `tenants/${tenantId}/backups/${jobId}.json.gz`, name: `backup-${stamp()}.json.gz` };
          await putObject(out.key, b.body, 'application/gzip');
          break;
        }
        case ErpJob.Labels: {
          const pdf = await buildLabels(tenantId!, job.data.itens, job.data.modelo);
          out = { key: `tenants/${tenantId}/labels/${jobId}.pdf`, name: `etiquetas-${stamp()}.pdf` };
          await putObject(out.key, pdf, 'application/pdf');
          break;
        }
        case ErpJob.OfxImport: {
          const text = (await getObject(job.data.key)).toString('latin1');
          const r = await importOfx(tenantId!, job.data.conta_id, text);
          this.log.log(`OFX: ${r.created} novos, ${r.skipped} ignorados`);
          await setJob(jobId, { status: 'done', error: `${r.created} lançamentos importados, ${r.skipped} ignorados` });
          return r;
        }
        case ErpJob.NfeTransmit:
          await transmitNfe(tenantId!, job.data.nfeId, job.data.kind);
          break;
        case ErpJob.IntegrationSync:
          throw Object.assign(new Error('Adaptador do canal ainda não configurado (Shopee/TikTok Shop aguardam credenciais de API)'), { fatal: true });
        default:
          this.log.warn(`Job desconhecido: ${job.name}`);
      }
      await setJob(jobId, { status: 'done', result_key: out?.key, result_name: out?.name });
      return out ?? { ok: true };
    } catch (e) {
      const err = e as Error & { fatal?: boolean };
      this.log.error(`${job.name} ${job.id}: ${err.message}`);
      if (err.fatal) { await this.fail(job, err.message); return; } // sem retry
      throw err;
    }
  }

  private async fail(job: Job<ErpJobPayload & Record<string, any>>, msg: string) {
    await setJob(job.data.jobId, { status: 'failed', error: msg.slice(0, 500) });
    if (job.name === ErpJob.NfeTransmit && job.data.kind === 'autorizacao') {
      await api(`nfe/${job.data.tenantId}/${job.data.nfeId}/result`, { kind: 'autorizacao', ok: false, motivo: `Falha na transmissão: ${msg}`.slice(0, 400), etapa: 'transmissao' }).catch(() => undefined);
    }
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job<ErpJobPayload & Record<string, any>> | undefined, err: Error) {
    if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) return;
    await this.fail(job, err.message).catch((e) => this.log.error(`fail handler: ${e.message}`));
  }
}
