import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser, JwtUserClaims } from '@repo/domain';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { AuthorizationService } from './authorization.service';

function isJwtUserClaims(u: unknown): u is JwtUserClaims {
  if (!u || typeof u !== 'object') return false;
  const o = u as Record<string, unknown>;
  return (
    typeof o.sub === 'string' &&
    typeof o.email === 'string' &&
    typeof o.approvalStatus === 'string' &&
    (o.tenantId === null || o.tenantId === undefined || typeof o.tenantId === 'string')
  );
}

@Injectable()
export class LoadUserAuthorizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: AuthorizationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<{
      user?: JwtUserClaims | AuthenticatedUser;
    }>();

    if (!isJwtUserClaims(req.user)) {
      return true;
    }

    const base = req.user;
    if (Array.isArray((base as AuthenticatedUser).permissions)) {
      return true;
    }

    const eff = await this.authorizationService.getEffectivePermissions(base.sub);
    const merged: AuthenticatedUser = {
      sub: base.sub,
      email: base.email,
      approvalStatus: base.approvalStatus,
      tenantId: base.tenantId ?? eff.tenantId,
      tenantSlug: eff.tenantSlug,
      permissions: eff.permissions,
      groupSlugs: eff.groups.map((g) => g.slug),
      groups: eff.groups,
    };
    req.user = merged;
    return true;
  }
}
