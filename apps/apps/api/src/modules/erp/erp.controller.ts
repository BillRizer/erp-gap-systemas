import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req } from '@nestjs/common';
import type { AuthenticatedUser } from '@repo/domain';
import { AllowAuthenticated } from '../../common/decorators/allow-authenticated.decorator';
import { ErpService } from './erp.service';
import { MENU, MODULES, RESOURCES } from './registry';

type Req_ = { user?: AuthenticatedUser };

@Controller('erp')
@AllowAuthenticated()
export class ErpController {
  constructor(private readonly erp: ErpService) {}

  private scope(req: Req_) {
    const u = req.user;
    if (!u?.tenantId) throw new ForbiddenException('Acesso restrito a usuários de uma empresa');
    return { tenantId: u.tenantId, userId: (u as any).sub ?? null, perms: new Set(u.permissions ?? []) };
  }
  private need(req: Req_, resource: string, write: boolean) {
    const s = this.scope(req);
    const res = this.erp.resource(resource);
    if (!s.perms.has(`${res.module}.${write ? 'write' : 'read'}`)) throw new ForbiddenException('Sem permissão para este módulo');
    return s;
  }

  /** Menu + recursos que o usuário pode ver (conforme módulos da empresa e permissões do perfil). */
  @Get('meta')
  meta(@Req() req: Req_) {
    const s = this.scope(req);
    const canRead = (m: string) => s.perms.has(`${m}.read`);
    const menu = MENU.filter((g) => canRead(g.module));
    const used = new Set(menu.flatMap((g) => g.items.map((i) => i.resource).filter(Boolean)));
    const resources = Object.fromEntries(Object.entries(RESOURCES).filter(([k, r]) => canRead(r.module) && (used.has(k) || true)).map(([k, r]) => [k, { ...r, canWrite: s.perms.has(`${r.module}.write`) }]));
    return { menu, modules: MODULES.filter((m) => canRead(m.slug)), resources };
  }

  @Get(':resource/singleton')
  getSingleton(@Req() req: Req_, @Param('resource') resource: string) {
    const s = this.need(req, resource, false);
    return this.erp.getSingleton(s.tenantId, resource);
  }

  @Put(':resource/singleton')
  saveSingleton(@Req() req: Req_, @Param('resource') resource: string, @Body() body: unknown) {
    const s = this.need(req, resource, true);
    return this.erp.saveSingleton(s.tenantId, s.userId, resource, body);
  }

  @Get(':resource')
  list(@Req() req: Req_, @Param('resource') resource: string, @Query() query: Record<string, string>) {
    const s = this.need(req, resource, false);
    const page = Math.max(1, Number(query.page) || 1);
    const size = Math.min(200, Math.max(1, Number(query.size) || 20));
    return this.erp.list(s.tenantId, s.userId, resource, { q: query.q, page, size, sort: query.sort, active: query.active, raw: query });
  }

  @Get(':resource/:id')
  get(@Req() req: Req_, @Param('resource') resource: string, @Param('id', ParseUUIDPipe) id: string) {
    const s = this.need(req, resource, false);
    return this.erp.get(s.tenantId, s.userId, resource, id);
  }

  @Post(':resource')
  create(@Req() req: Req_, @Param('resource') resource: string, @Body() body: unknown) {
    const s = this.need(req, resource, true);
    return this.erp.create(s.tenantId, s.userId, resource, body);
  }

  @Patch(':resource/:id')
  update(@Req() req: Req_, @Param('resource') resource: string, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const s = this.need(req, resource, true);
    return this.erp.update(s.tenantId, s.userId, resource, id, body);
  }

  @Put(':resource/:id/active')
  setActive(@Req() req: Req_, @Param('resource') resource: string, @Param('id', ParseUUIDPipe) id: string, @Body() body: { active: boolean }) {
    const s = this.need(req, resource, true);
    return this.erp.setActive(s.tenantId, s.userId, resource, id, !!body?.active);
  }

  @Delete(':resource/:id')
  remove(@Req() req: Req_, @Param('resource') resource: string, @Param('id', ParseUUIDPipe) id: string) {
    const s = this.need(req, resource, true);
    return this.erp.remove(s.tenantId, s.userId, resource, id);
  }

  @Post(':resource/:id/actions/:action')
  action(@Req() req: Req_, @Param('resource') resource: string, @Param('id', ParseUUIDPipe) id: string, @Param('action') action: string, @Body() body: Record<string, unknown>) {
    const s = this.need(req, resource, true);
    return this.erp.runAction(s.tenantId, s.userId, resource, id, action, body ?? {});
  }
}
