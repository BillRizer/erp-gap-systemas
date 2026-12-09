import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { ZodError } from 'zod';
import { RESOURCES } from './registry';
import { RULES } from './rules';
import type { Field, Resource } from './erp.types';
import type { Rec, RuleCtx } from './rules/rule.types';
import { buildResourceSchema, collectRefs } from './lib/schema-builder';
import { digits } from './lib/doc-validators';

export interface ListParams {
  q?: string;
  page: number;
  size: number;
  sort?: string;
  active?: string;
  raw: Record<string, unknown>;
}

const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type Row = { id: string; code: number; data: any; active: boolean; created_at: Date; updated_at: Date };
const toRec = (r: Row): Rec => ({ id: r.id, code: r.code, data: r.data, active: r.active, createdAt: r.created_at, updatedAt: r.updated_at });

/** TypeORM devolve [linhas, contagem] em UPDATE ... RETURNING no Postgres. */
export async function qrows<T = any>(em: EntityManager, sql: string, args: unknown[] = []): Promise<T[]> {
  const r = await em.query(sql, args);
  return Array.isArray(r) && r.length === 2 && Array.isArray(r[0]) && typeof r[1] === 'number' ? r[0] : r;
}

@Injectable()
export class ErpService {
  constructor(@InjectDataSource() private readonly ds: DataSource, private readonly moduleRef: ModuleRef) {}

  /** Serviços de infraestrutura (fila, storage, certificado) para as regras, sem dependência circular. */
  svc<T>(cls: new (...a: any[]) => T): T {
    return this.moduleRef.get(cls, { strict: false });
  }

  resource(key: string): Resource {
    const r = RESOURCES[key];
    if (!r) throw new NotFoundException(`Recurso desconhecido: ${key}`);
    return r;
  }

  private ctx(em: EntityManager, tenantId: string, userId: string | null): RuleCtx {
    return { em, tenantId, userId, erp: this };
  }

  tx<T>(tenantId: string, userId: string | null, fn: (ctx: RuleCtx) => Promise<T>): Promise<T> {
    return this.ds.transaction((em) => fn(this.ctx(em, tenantId, userId)));
  }

  // ---------- leitura ----------
  async getRec(em: EntityManager, tenantId: string, resource: string, id: string, lock = false): Promise<Rec> {
    const rows: Row[] = await em.query(
      `SELECT * FROM erp_records WHERE tenant_id=$1 AND resource=$2 AND id=$3 AND deleted_at IS NULL ${lock ? 'FOR UPDATE' : ''}`,
      [tenantId, resource, id],
    );
    if (!rows[0]) throw new NotFoundException('Registro não encontrado');
    return toRec(rows[0]);
  }

  async findMany(em: EntityManager, tenantId: string, resource: string, ids: string[]): Promise<Rec[]> {
    if (!ids.length) return [];
    const rows: Row[] = await em.query(
      `SELECT * FROM erp_records WHERE tenant_id=$1 AND resource=$2 AND id = ANY($3) AND deleted_at IS NULL`,
      [tenantId, resource, ids],
    );
    return rows.map(toRec);
  }

  /** Todos os registros ativos de um recurso (uso interno em regras/relatórios). */
  async all(em: EntityManager, tenantId: string, resource: string, where = '', params: unknown[] = []): Promise<Rec[]> {
    const rows: Row[] = await em.query(
      `SELECT * FROM erp_records WHERE tenant_id=$1 AND resource=$2 AND deleted_at IS NULL ${where} ORDER BY code`,
      [tenantId, resource, ...params],
    );
    return rows.map(toRec);
  }

  labelOf(res: Resource, rec: Rec): string {
    const keys = Array.isArray(res.label) ? res.label : [res.label];
    const parts = keys.map((k) => rec.data[k]).filter((v) => v !== undefined && v !== null && v !== '');
    return parts.length ? parts.join(' · ') : `#${rec.code}`;
  }

  private async labelsFor(em: EntityManager, tenantId: string, recs: Rec[], res: Resource): Promise<Record<string, string>> {
    const need = new Map<string, Set<string>>();
    for (const r of recs) for (const [k, ids] of collectRefs(res, r.data)) {
      if (!need.has(k)) need.set(k, new Set());
      ids.forEach((i) => need.get(k)!.add(i));
    }
    const labels: Record<string, string> = {};
    for (const [k, ids] of need) {
      const target = RESOURCES[k];
      if (!target) continue;
      for (const r of await this.findMany(em, tenantId, k, [...ids])) labels[r.id] = this.labelOf(target, r);
    }
    return labels;
  }

  private serialize(rec: Rec, computed?: Record<string, unknown>, res?: Resource) {
    const locked = res ? RULES[res.key]?.lockedReason?.(rec) ?? null : null;
    return { id: rec.id, code: rec.code, active: rec.active, createdAt: rec.createdAt, updatedAt: rec.updatedAt, data: rec.data, computed: computed ?? {}, locked };
  }

  async list(tenantId: string, userId: string | null, key: string, p: ListParams) {
    const res = this.resource(key);
    if (res.source === 'audit') return this.auditList(tenantId, key, p);
    const where: string[] = ['tenant_id=$1', 'resource=$2', 'deleted_at IS NULL'];
    const args: unknown[] = [tenantId, key];
    const push = (v: unknown) => { args.push(v); return `$${args.length}`; };
    if (p.q?.trim()) where.push(`search ILIKE ${push(`%${strip(p.q.trim())}%`)}`);
    if (p.active === 'true') where.push('active = true');
    if (p.active === 'false') where.push('active = false');
    const fieldOf = (k: string): Field | undefined => res.fields.find((f) => f.key === k);
    for (const [rk, rv] of Object.entries(p.raw)) {
      if (typeof rv !== 'string' || rv === '') continue;
      const m = rk.match(/^(f|min|max)\.(\w+)$/);
      if (!m) continue;
      const f = fieldOf(m[2]);
      if (!f) continue;
      const col = `data->>${push(f.key)}`;
      if (m[1] === 'f') where.push(f.type === 'text' || f.type === 'textarea' ? `${col} ILIKE ${push(`%${rv}%`)}` : `${col} = ${push(rv)}`);
      else if (['number', 'money', 'integer', 'percent'].includes(f.type)) where.push(`(${col})::numeric ${m[1] === 'min' ? '>=' : '<='} ${push(Number(rv))}`);
      else where.push(`${col} ${m[1] === 'min' ? '>=' : '<='} ${push(rv)}`);
    }
    const whereArgs = args.length;
    let order = 'code DESC';
    const sortKey = p.sort ?? res.defaultSort;
    if (sortKey) {
      const [k, dir] = sortKey.split(':');
      const d = dir === 'asc' ? 'ASC' : 'DESC';
      if (k === 'code' || k === 'createdAt') order = `${k === 'code' ? 'code' : 'created_at'} ${d}`;
      else if (fieldOf(k)) order = `data->>${push(k)} ${d}, code DESC`;
    }
    const w = where.join(' AND ');
    const [{ n }] = await this.ds.query(`SELECT count(*)::int n FROM erp_records WHERE ${w}`, args.slice(0, whereArgs));
    const rows: Row[] = await this.ds.query(
      `SELECT * FROM erp_records WHERE ${w} ORDER BY ${order} LIMIT ${p.size} OFFSET ${(p.page - 1) * p.size}`,
      args,
    );
    const recs = rows.map(toRec);
    const em = this.ds.manager;
    const labels = await this.labelsFor(em, tenantId, recs, res);
    const comp = (await RULES[key]?.decorate?.(this.ctx(em, tenantId, userId), recs)) ?? {};
    return {
      data: recs.map((r) => this.serialize(r, comp[r.id], res)),
      labels,
      meta: { currentPage: p.page, perPage: p.size, totalItems: n, totalPages: n ? Math.ceil(n / p.size) : 0 },
    };
  }

  async auditList(tenantId: string, key: string, p: ListParams) {
    const where = ['l.tenant_id=$1'];
    const args: unknown[] = [tenantId];
    if (key === 'os-logs') where.push(`l.resource='ordens-servico'`);
    if (p.q?.trim()) { args.push(`%${p.q.trim()}%`); where.push(`(l.summary ILIKE $2 OR l.action ILIKE $2 OR l.resource ILIKE $2)`); }
    const w = where.join(' AND ');
    const [{ n }] = await this.ds.query(`SELECT count(*)::int n FROM erp_audit_log l WHERE ${w}`, args);
    const rows = await this.ds.query(
      `SELECT l.id, l.resource, l.record_id, l.action, l.summary, l.created_at, COALESCE(p.full_name, u.email) AS usuario
       FROM erp_audit_log l LEFT JOIN users u ON u.id=l.user_id LEFT JOIN profiles p ON p.user_id=u.id
       WHERE ${w} ORDER BY l.id DESC LIMIT ${p.size} OFFSET ${(p.page - 1) * p.size}`, args);
    return { audit: true, data: rows, labels: {}, meta: { currentPage: p.page, perPage: p.size, totalItems: n, totalPages: n ? Math.ceil(n / p.size) : 0 } };
  }

  async getSingleton(tenantId: string, key: string) {
    const res = this.resource(key);
    if (!res.singleton) throw new NotFoundException('Recurso não é singleton');
    const [row]: Row[] = await this.ds.query(`SELECT * FROM erp_records WHERE tenant_id=$1 AND resource=$2 AND deleted_at IS NULL LIMIT 1`, [tenantId, key]);
    if (!row) return { id: null, code: 0, active: true, createdAt: null, updatedAt: null, data: Object.fromEntries(res.fields.filter((f) => f.default !== undefined).map((f) => [f.key, f.default])), computed: {}, locked: null, labels: {} };
    return this.get(tenantId, null, key, row.id);
  }

  async saveSingleton(tenantId: string, userId: string | null, key: string, input: unknown) {
    const res = this.resource(key);
    if (!res.singleton) throw new NotFoundException('Recurso não é singleton');
    return this.tx(tenantId, userId, async (c) => {
      const [row]: Row[] = await c.em.query(`SELECT * FROM erp_records WHERE tenant_id=$1 AND resource=$2 AND deleted_at IS NULL LIMIT 1 FOR UPDATE`, [tenantId, key]);
      const rec = row ? await this.updateIn(c, key, row.id, input) : await this.createIn(c, key, input);
      return this.get(tenantId, userId, key, rec.id, c.em);
    });
  }

  async get(tenantId: string, userId: string | null, key: string, id: string, em: EntityManager = this.ds.manager) {
    const res = this.resource(key);
    const rec = await this.getRec(em, tenantId, key, id);
    const labels = await this.labelsFor(em, tenantId, [rec], res);
    const comp = (await RULES[key]?.decorate?.(this.ctx(em, tenantId, userId), [rec])) ?? {};
    return { ...this.serialize(rec, comp[rec.id], res), labels };
  }

  // ---------- escrita ----------
  private validate(res: Resource, input: unknown): Record<string, any> {
    try {
      return buildResourceSchema(res).parse(input) as Record<string, any>;
    } catch (e) {
      if (e instanceof ZodError) {
        const errors = e.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
        throw new BadRequestException({ message: errors[0]?.message ?? 'Dados inválidos', errors });
      }
      throw e;
    }
  }

  /** Campos readOnly são calculados pelas regras: sobrevivem à validação do restante. */
  private keepComputed(res: Resource, ruleOut: Record<string, any>, validated: Record<string, any>) {
    const extra = Object.fromEntries(res.fields.filter((f) => f.readOnly && ruleOut[f.key] !== undefined).map((f) => [f.key, ruleOut[f.key]]));
    return { ...validated, ...extra };
  }

  private async checkRefs(ctx: RuleCtx, res: Resource, data: Record<string, any>) {
    for (const [target, ids] of collectRefs(res, data)) {
      const found = await this.findMany(ctx.em, ctx.tenantId, target, [...ids]);
      if (found.length !== ids.size) throw new BadRequestException(`Referência inexistente em "${RESOURCES[target]?.singular ?? target}"`);
    }
  }

  private searchText(res: Resource, code: number, data: Record<string, any>): string {
    const parts = res.search.map((k) => data[k]).filter((v) => v !== undefined && v !== null).map(String);
    parts.push(String(code));
    return strip(parts.join(' '));
  }

  private normUnique(f: Field, v: unknown): string {
    const s = String(v);
    return ['cpf', 'cnpj', 'cpfcnpj'].includes(f.type) ? digits(s) : strip(s.trim());
  }

  private async syncUnique(ctx: RuleCtx, res: Resource, id: string, data: Record<string, any>) {
    const uniques = res.fields.filter((f) => f.unique);
    if (!uniques.length) return;
    await ctx.em.query(`DELETE FROM erp_unique_keys WHERE record_id=$1`, [id]);
    for (const f of uniques) {
      if (data[f.key] === undefined || data[f.key] === null || data[f.key] === '') continue;
      try {
        await ctx.em.query(`SAVEPOINT uq`);
        await ctx.em.query(
          `INSERT INTO erp_unique_keys (tenant_id,resource,field,value,record_id) VALUES ($1,$2,$3,$4,$5)`,
          [ctx.tenantId, res.key, f.key, this.normUnique(f, data[f.key]), id],
        );
        await ctx.em.query(`RELEASE SAVEPOINT uq`);
      } catch (e: any) {
        await ctx.em.query(`ROLLBACK TO SAVEPOINT uq`);
        if (e?.code === '23505') throw new ConflictException(`${f.label} já cadastrado`);
        throw e;
      }
    }
  }

  private async nextCode(ctx: RuleCtx, resource: string): Promise<number> {
    const [{ last }] = await ctx.em.query(
      `INSERT INTO erp_sequences (tenant_id,resource,last) VALUES ($1,$2,1)
       ON CONFLICT (tenant_id,resource) DO UPDATE SET last = erp_sequences.last + 1 RETURNING last`,
      [ctx.tenantId, resource],
    );
    return last;
  }

  async audit(ctx: RuleCtx, resource: string, recordId: string | null, action: string, summary?: string) {
    await ctx.em.query(
      `INSERT INTO erp_audit_log (tenant_id,user_id,resource,record_id,action,summary) VALUES ($1,$2,$3,$4,$5,$6)`,
      [ctx.tenantId, ctx.userId, resource, recordId, action, summary ?? null],
    );
  }

  /** Cria um registro com validação completa + regras. Também usado por regras de outros recursos. */
  async createIn(ctx: RuleCtx, key: string, input: unknown, opts: { skipValidate?: boolean } = {}): Promise<Rec> {
    const res = this.resource(key);
    let data = opts.skipValidate ? (input as Record<string, any>) : this.validate(res, input);
    const rules = RULES[key];
    if (rules?.beforeSave) data = await rules.beforeSave(ctx, data);
    data = opts.skipValidate ? data : this.keepComputed(res, data, this.validate(res, data));
    await this.checkRefs(ctx, res, data);
    const code = await this.nextCode(ctx, key);
    const [row]: Row[] = await ctx.em.query(
      `INSERT INTO erp_records (tenant_id,resource,code,data,search,active,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [ctx.tenantId, key, code, JSON.stringify(data), this.searchText(res, code, data), data.ativo !== false, ctx.userId],
    );
    const rec = toRec(row);
    await this.syncUnique(ctx, res, rec.id, data);
    await rules?.afterSave?.(ctx, rec);
    await this.audit(ctx, key, rec.id, 'create', this.labelOf(res, rec));
    return rec;
  }

  async updateIn(ctx: RuleCtx, key: string, id: string, patch: unknown): Promise<Rec> {
    const res = this.resource(key);
    const existing = await this.getRec(ctx.em, ctx.tenantId, key, id, true);
    const locked = RULES[key]?.lockedReason?.(existing);
    if (locked) throw new ConflictException(locked);
    const merged = { ...existing.data, ...(patch as object) };
    // campos readOnly vêm do servidor: mantêm o valor existente
    for (const f of res.fields) if (f.readOnly) delete merged[f.key];
    let data = this.validate(res, merged);
    const rules = RULES[key];
    if (rules?.beforeSave) {
      const out = await rules.beforeSave(ctx, data, existing);
      data = this.keepComputed(res, out, this.validate(res, out));
    }
    await this.checkRefs(ctx, res, data);
    const kept = Object.fromEntries(res.fields.filter((f) => f.readOnly).map((f) => [f.key, data[f.key] ?? existing.data[f.key]]).filter(([, v]) => v !== undefined));
    const known = new Set(res.fields.map((f) => f.key));
    const extras = Object.fromEntries(Object.entries(existing.data).filter(([k]) => !known.has(k)));
    const finalData = { ...extras, ...data, ...kept };
    const [row] = await qrows<Row>(ctx.em, `UPDATE erp_records SET data=$1, search=$2, active=$3, updated_at=now() WHERE id=$4 RETURNING *`,
      [JSON.stringify(finalData), this.searchText(res, existing.code, finalData), finalData.ativo !== false, id],
    );
    const rec = toRec(row);
    await this.syncUnique(ctx, res, id, finalData);
    await rules?.afterSave?.(ctx, rec, existing);
    await this.audit(ctx, key, id, 'update', this.labelOf(res, rec));
    return rec;
  }

  /** Grava `data` diretamente (valores calculados pelo servidor, ex.: status/totais) sem validar de novo. */
  async patchData(ctx: RuleCtx, key: string, id: string, patch: Record<string, any>): Promise<Rec> {
    const res = this.resource(key);
    const [row] = await qrows<Row>(ctx.em, `UPDATE erp_records SET data = data || $1::jsonb, updated_at=now() WHERE id=$2 AND tenant_id=$3 RETURNING *`,
      [JSON.stringify(patch), id, ctx.tenantId],
    );
    if (!row) throw new NotFoundException('Registro não encontrado');
    const rec = toRec(row);
    await ctx.em.query(`UPDATE erp_records SET search=$1 WHERE id=$2`, [this.searchText(res, rec.code, rec.data), id]);
    return rec;
  }

  async removeIn(ctx: RuleCtx, key: string, id: string): Promise<void> {
    const res = this.resource(key);
    const rec = await this.getRec(ctx.em, ctx.tenantId, key, id, true);
    const locked = RULES[key]?.lockedReason?.(rec);
    if (locked) throw new ConflictException(locked);
    await RULES[key]?.beforeDelete?.(ctx, rec);
    // integridade referencial: nada que aponte para este registro pode existir
    const used: { resource: string }[] = await ctx.em.query(
      `SELECT DISTINCT r.resource FROM erp_refs x JOIN erp_records r ON r.id = x.record_id WHERE x.target_id=$1 AND r.tenant_id=$2 AND r.deleted_at IS NULL LIMIT 3`,
      [id, ctx.tenantId],
    );
    if (used.length) {
      const names = used.map((u) => RESOURCES[u.resource]?.title ?? u.resource).join(', ');
      throw new ConflictException(`Não é possível excluir: registro em uso por ${names}. Inative-o em vez de excluir.`);
    }
    await ctx.em.query(`UPDATE erp_records SET deleted_at=now() WHERE id=$1`, [id]);
    await ctx.em.query(`DELETE FROM erp_unique_keys WHERE record_id=$1`, [id]);
    await this.audit(ctx, key, id, 'delete', this.labelOf(res, rec));
  }

  create(tenantId: string, userId: string | null, key: string, input: unknown) {
    this.assertWritable(key);
    return this.tx(tenantId, userId, async (c) => this.get(tenantId, userId, key, (await this.createIn(c, key, input)).id, c.em));
  }
  update(tenantId: string, userId: string | null, key: string, id: string, input: unknown) {
    this.assertWritable(key);
    return this.tx(tenantId, userId, async (c) => this.get(tenantId, userId, key, (await this.updateIn(c, key, id, input)).id, c.em));
  }
  remove(tenantId: string, userId: string | null, key: string, id: string) {
    this.assertWritable(key);
    return this.tx(tenantId, userId, (c) => this.removeIn(c, key, id)).then(() => ({ ok: true }));
  }
  private assertWritable(key: string) {
    if (this.resource(key).readOnly) throw new ForbiddenException('Recurso somente leitura');
  }

  async setActive(tenantId: string, userId: string | null, key: string, id: string, active: boolean) {
    return this.tx(tenantId, userId, async (c) => {
      await this.getRec(c.em, tenantId, key, id, true);
      await c.em.query(`UPDATE erp_records SET active=$1, data = data || jsonb_build_object('ativo',$1::boolean), updated_at=now() WHERE id=$2`, [active, id]);
      await this.audit(c, key, id, active ? 'activate' : 'deactivate');
      return { ok: true };
    });
  }

  async runAction(tenantId: string, userId: string | null, key: string, id: string, action: string, payload: Record<string, any>) {
    this.resource(key);
    const fn = RULES[key]?.actions?.[action];
    if (!fn) throw new NotFoundException(`Ação desconhecida: ${action}`);
    return this.tx(tenantId, userId, async (c) => {
      const rec = await this.getRec(c.em, tenantId, key, id, true);
      const out = await fn(c, rec, payload ?? {});
      await this.audit(c, key, id, `action:${action}`);
      return out ?? { ok: true };
    });
  }
}
