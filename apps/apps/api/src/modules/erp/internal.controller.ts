import { BadRequestException, Body, CanActivate, Controller, ExecutionContext, Injectable, Logger, Param, ParseUUIDPipe, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { InjectDataSource } from '@nestjs/typeorm';
import { timingSafeEqual } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Public } from '../../common/decorators/public.decorator';
import { ErpService } from './erp.service';
import { today } from './lib/finance';
import { gerarCobrancaContrato } from './rules/misc.rules';

/** Autenticação worker → API: cabeçalho X-Internal-Key com segredo compartilhado. */
@Injectable()
export class InternalKeyGuard implements CanActivate {
  canActivate(c: ExecutionContext): boolean {
    const expected = process.env.INTERNAL_API_KEY;
    const got = String(c.switchToHttp().getRequest().headers['x-internal-key'] ?? '');
    if (!expected || expected.length < 16) throw new UnauthorizedException();
    const a = Buffer.from(got), b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException();
    return true;
  }
}

/** Endpoints chamados só pelo worker: toda regra de negócio continua na API. */
@Controller('internal')
@SkipThrottle()
@Public()
@UseGuards(InternalKeyGuard)
export class InternalController {
  private readonly log = new Logger('Internal');
  constructor(private readonly erp: ErpService, @InjectDataSource() private readonly ds: DataSource) {}

  /** Cobrança recorrente: gera os lançamentos vencidos de todos os contratos ativos. */
  @Post('contracts/bill')
  async billContracts() {
    const due: { id: string; tenant_id: string }[] = await this.ds.query(
      `SELECT id, tenant_id FROM erp_records WHERE resource='contratos' AND deleted_at IS NULL AND data->>'status'='ativo' AND data->>'proxima_cobranca' <= $1 ORDER BY tenant_id, data->>'proxima_cobranca' LIMIT 500`, [today()]);
    let generated = 0, failed = 0;
    for (const c of due) {
      try {
        await this.erp.tx(c.tenant_id, null, async (ctx) => {
          // trava o contrato e reavalia (outra execução pode ter cobrado)
          // recupera períodos atrasados (máx. 12 por execução)
          for (let n = 0; n < 12; n++) {
            const [row] = await ctx.em.query(`SELECT id, code, data FROM erp_records WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [c.id]);
            if (!row || row.data.status !== 'ativo' || row.data.proxima_cobranca > today()) break;
            await gerarCobrancaContrato(ctx, { id: row.id, code: row.code, data: row.data } as any);
            generated++;
          }
        });
      } catch (e) { failed++; this.log.warn(`Contrato ${c.id}: ${(e as Error).message}`); }
    }
    return { due: due.length, generated, failed };
  }

  /** Itens do OFX já lidos pelo worker: cria os que ainda não existem (por FITID). */
  @Post('ofx/:tenantId')
  async ofx(@Param('tenantId', ParseUUIDPipe) tenantId: string, @Body() body: { conta_id: string; itens: { data: string; descricao: string; valor: number; fitid: string }[] }) {
    if (!body?.conta_id || !Array.isArray(body.itens)) throw new BadRequestException('Payload inválido');
    return this.erp.tx(tenantId, null, async (ctx) => {
      const [conta] = await this.erp.findMany(ctx.em, tenantId, 'contas-bancarias', [body.conta_id]);
      if (!conta) throw new BadRequestException('Conta bancária inválida');
      const existing = new Set<string>((await ctx.em.query(`SELECT data->>'fitid' f FROM erp_records WHERE tenant_id=$1 AND resource='extrato-itens' AND data->>'conta_id'=$2 AND deleted_at IS NULL`, [tenantId, body.conta_id])).map((r: any) => r.f));
      let created = 0, skipped = 0;
      for (const i of body.itens) {
        if (!i.fitid || existing.has(i.fitid) || !/^\d{4}-\d{2}-\d{2}$/.test(i.data) || !Number.isFinite(i.valor)) { skipped++; continue; }
        existing.add(i.fitid);
        await this.erp.createIn(ctx, 'extrato-itens', { conta_id: body.conta_id, data: i.data, descricao: String(i.descricao ?? '').slice(0, 200), valor: i.valor, fitid: i.fitid, status: 'pendente' }, { skipValidate: true });
        created++;
      }
      return { created, skipped };
    });
  }

  /** Resultado da SEFAZ (autorização, rejeição ou cancelamento). */
  @Post('nfe/:tenantId/:id/result')
  async nfeResult(@Param('tenantId', ParseUUIDPipe) tenantId: string, @Param('id', ParseUUIDPipe) id: string,
    @Body() b: { kind: 'autorizacao' | 'cancelamento'; ok: boolean; cStat?: string; motivo?: string; protocolo?: string; xml_key?: string; etapa?: string }) {
    return this.erp.tx(tenantId, null, async (ctx) => {
      const [nfe] = await this.erp.findMany(ctx.em, tenantId, 'nfe-emitidas', [id]);
      if (!nfe) throw new BadRequestException('NF-e não encontrada');
      await this.erp.createIn(ctx, 'nfe-logs', { nfe_id: id, etapa: b.etapa ?? b.kind, codigo: b.cStat, mensagem: String(b.motivo ?? (b.ok ? 'OK' : 'Falha')).slice(0, 500) }, { skipValidate: true });
      if (b.kind === 'autorizacao') {
        if (nfe.data.status !== 'processando') return { ignored: true };
        await this.erp.patchData(ctx, 'nfe-emitidas', id, b.ok
          ? { status: 'autorizada', protocolo: b.protocolo, xml_autorizado_key: b.xml_key, motivo: null }
          : { status: 'rejeitada', motivo: `${b.cStat ?? ''} ${b.motivo ?? ''}`.trim() });
      } else {
        const [ev] = await ctx.em.query(`SELECT id FROM erp_records WHERE tenant_id=$1 AND resource='nfe-eventos' AND data->>'nfe_id'=$2 AND data->>'status'='pendente' AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1`, [tenantId, id]);
        if (ev) await this.erp.patchData(ctx, 'nfe-eventos', ev.id, { status: b.ok ? 'homologado' : 'rejeitado', protocolo: b.protocolo });
        if (b.ok && nfe.data.status === 'autorizada') await this.erp.patchData(ctx, 'nfe-emitidas', id, { status: 'cancelada' });
      }
      return { ok: true };
    });
  }
}
