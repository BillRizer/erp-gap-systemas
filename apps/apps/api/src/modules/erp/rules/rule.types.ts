import type { EntityManager } from 'typeorm';

export interface Rec {
  id: string;
  code: number;
  data: Record<string, any>;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RuleCtx {
  em: EntityManager;
  tenantId: string;
  userId: string | null;
  erp: import('../erp.service').ErpService;
}

/** Regras de negócio de um recurso. Rodam dentro da transação do request. */
export interface ResourceRules {
  /** Valida/normaliza/calcula antes de gravar. Lançar BadRequest/Conflict para recusar. */
  beforeSave?(ctx: RuleCtx, data: Record<string, any>, existing?: Rec): Promise<Record<string, any>> | Record<string, any>;
  afterSave?(ctx: RuleCtx, rec: Rec, existing?: Rec): Promise<void>;
  beforeDelete?(ctx: RuleCtx, rec: Rec): Promise<void>;
  /** Motivo pelo qual o registro não pode ser editado (ex.: pedido faturado). */
  lockedReason?(rec: Rec): string | null;
  /** Campos calculados anexados às linhas da listagem (ex.: saldo de estoque). */
  decorate?(ctx: RuleCtx, rows: Rec[]): Promise<Record<string, Record<string, unknown>>>;
  actions?: Record<string, (ctx: RuleCtx, rec: Rec, payload: Record<string, any>) => Promise<Record<string, any> | void>>;
}
