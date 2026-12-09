import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser } from '@repo/domain';
import { TENANT_SCOPED_KEY } from '../decorators/tenant-scoped.decorator';

export type TenantScopedRequest = {
  user?: AuthenticatedUser;
  tenantScopeId?: string;
};

@Injectable()
export class TenantScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const tenantScoped = this.reflector.getAllAndOverride<boolean>(TENANT_SCOPED_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!tenantScoped) {
      return true;
    }

    const req = context.switchToHttp().getRequest<TenantScopedRequest>();
    const user = req.user;
    if (!user?.tenantId) {
      throw new ForbiddenException('Tenant scope required');
    }
    req.tenantScopeId = user.tenantId;
    return true;
  }
}
