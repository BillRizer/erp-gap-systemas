/** Fila única de trabalhos assíncronos do ERP (API enfileira, worker executa). */
export const ERP_QUEUE_NAME = 'erp.jobs';

export const ErpJob = {
  Report: 'report',
  Backup: 'backup',
  Labels: 'labels',
  OfxImport: 'ofx-import',
  NfeTransmit: 'nfe-transmit',
  IntegrationSync: 'integration-sync',
  /** repetível: cobrança de contratos recorrentes */
  ContractsBill: 'contracts-bill',
  /** repetível: sincronização periódica das lojas */
  IntegrationsTick: 'integrations-tick',
} as const;
export type ErpJobName = (typeof ErpJob)[keyof typeof ErpJob];

export interface ErpJobPayload {
  /** id em erp_jobs (quando o job tem acompanhamento) */
  jobId?: string;
  tenantId?: string;
  [key: string]: unknown;
}
