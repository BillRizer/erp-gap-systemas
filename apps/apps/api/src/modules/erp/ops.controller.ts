import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Query, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { AuthenticatedUser } from '@repo/domain';
import { ErpJob, REPORTS } from '@repo/shared';
import { AllowAuthenticated } from '../../common/decorators/allow-authenticated.decorator';
import { ErpService } from './erp.service';
import { JobsService } from './jobs.service';
import { OpsService } from './ops.service';
import { StorageService } from './storage.service';
import { today, addDays } from './lib/finance';
import { CertificateService } from './fiscal/certificate.service';

type Req_ = { user?: AuthenticatedUser };

@Controller('ops')
@AllowAuthenticated()
export class OpsController {
  constructor(
    private readonly ops: OpsService,
    private readonly jobs: JobsService,
    private readonly storage: StorageService,
    private readonly erp: ErpService,
    private readonly certs: CertificateService,
  ) {}

  private scope(req: Req_, perm?: string) {
    const u = req.user;
    if (!u?.tenantId) throw new ForbiddenException('Acesso restrito a usuários de uma empresa');
    if (perm && !(u.permissions ?? []).includes(perm)) throw new ForbiddenException('Sem permissão');
    return { tenantId: u.tenantId, userId: ((u as any).sub as string) ?? null };
  }

  @Get('dashboard')
  dashboard(@Req() req: Req_) {
    return this.ops.dashboard(this.scope(req).tenantId);
  }

  @Get('painel/vendas')
  painel(@Req() req: Req_, @Query('from') from?: string, @Query('to') to?: string) {
    const s = this.scope(req, 'vendas.read');
    const t = today();
    return this.ops.painelVendas(s.tenantId, from ?? `${t.slice(0, 8)}01`, to ?? t);
  }

  // ----- relatórios (execução assíncrona no worker) -----
  @Get('relatorios')
  catalog(@Req() req: Req_) {
    this.scope(req, 'relatorios.read');
    return REPORTS;
  }

  @Post('relatorios/:key')
  async runReport(@Req() req: Req_, @Param('key') key: string, @Body() body: { from?: string; to?: string; deposito_id?: string; formato?: 'xlsx' | 'csv' }) {
    const s = this.scope(req, 'relatorios.read');
    const def = REPORTS.find((r) => r.key === key);
    if (!def) throw new BadRequestException('Relatório desconhecido');
    const date = /^\d{4}-\d{2}-\d{2}$/;
    const from = body.from && date.test(body.from) ? body.from : addDays(today(), -30);
    const to = body.to && date.test(body.to) ? body.to : today();
    if (from > to) throw new BadRequestException('Período inválido');
    return this.jobs.enqueue(s.tenantId, s.userId, ErpJob.Report, def.title, { key, from, to, deposito_id: body.deposito_id, formato: body.formato === 'csv' ? 'csv' : 'xlsx' });
  }

  // ----- backup / etiquetas -----
  @Post('backup')
  backup(@Req() req: Req_) {
    const s = this.scope(req, 'configuracoes.write');
    return this.jobs.enqueue(s.tenantId, s.userId, ErpJob.Backup, 'Backup dos dados da empresa');
  }

  @Post('etiquetas')
  async labels(@Req() req: Req_, @Body() body: { produtos: { produto_id: string; copias: number }[]; modelo?: 'gondola' | 'pequena' }) {
    const s = this.scope(req, 'estoque.read');
    const itens = (body.produtos ?? []).filter((p) => p.produto_id && p.copias > 0).slice(0, 200);
    if (!itens.length) throw new BadRequestException('Selecione ao menos um produto');
    if (itens.reduce((a, p) => a + Math.min(p.copias, 500), 0) > 2000) throw new BadRequestException('Máximo de 2000 etiquetas por lote');
    const found = await this.erp.findMany(this.erp['ds'].manager, s.tenantId, 'produtos', itens.map((i) => i.produto_id));
    if (found.length !== new Set(itens.map((i) => i.produto_id)).size) throw new BadRequestException('Produto inexistente');
    return this.jobs.enqueue(s.tenantId, s.userId, ErpJob.Labels, 'Etiquetas de produtos', { itens: itens.map((i) => ({ produto_id: i.produto_id, copias: Math.min(i.copias, 500) })), modelo: body.modelo ?? 'gondola' });
  }

  // ----- OFX -----
  @Post('ofx')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  async ofx(@Req() req: Req_, @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined, @Body('conta_id') contaId?: string) {
    const s = this.scope(req, 'financeiro.write');
    if (!file) throw new BadRequestException('Envie o arquivo OFX');
    if (!contaId) throw new BadRequestException('Informe a conta bancária');
    const [c] = await this.erp.findMany(this.erp['ds'].manager, s.tenantId, 'contas-bancarias', [contaId]);
    if (!c) throw new BadRequestException('Conta bancária inválida');
    const key = `tenants/${s.tenantId}/ofx/${Date.now()}-${file.originalname.replace(/[^\w.-]/g, '_')}`;
    await this.storage.put(key, file.buffer, 'application/x-ofx');
    return this.jobs.enqueue(s.tenantId, s.userId, ErpJob.OfxImport, `Importação OFX: ${file.originalname}`, { key, conta_id: contaId });
  }

  // ----- certificado A1 -----
  @Post('fiscal/certificado')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 1024 * 1024 } }))
  async certificado(@Req() req: Req_, @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined, @Body('senha') senha?: string) {
    const s = this.scope(req, 'fiscal.write');
    if (!file || !senha) throw new BadRequestException('Envie o arquivo .pfx/.p12 e a senha');
    return this.certs.save(s.tenantId, s.userId, file.buffer, senha, file.originalname);
  }

  // ----- jobs -----
  @Get('jobs')
  listJobs(@Req() req: Req_, @Query('type') type?: string) {
    return this.jobs.list(this.scope(req).tenantId, type);
  }

  @Get('jobs/:id')
  getJob(@Req() req: Req_, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.get(this.scope(req).tenantId, id);
  }

  @Get('jobs/:id/download')
  async download(@Req() req: Req_, @Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const s = this.scope(req);
    const j = await this.jobs.get(s.tenantId, id);
    if (j.status !== 'done' || !j.result_key) throw new BadRequestException('Arquivo ainda não está pronto');
    const { stream, contentType, length } = await this.storage.getStream(j.result_key);
    res.setHeader('Content-Type', contentType ?? 'application/octet-stream');
    if (length) res.setHeader('Content-Length', String(length));
    res.setHeader('Content-Disposition', `attachment; filename="${(j.result_name ?? 'arquivo').replace(/"/g, '')}"`);
    stream.pipe(res);
  }
}
