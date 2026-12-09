import { SetMetadata } from '@nestjs/common';

export const TENANT_SCOPED_KEY = 'tenantScoped';

/** Route requires a tenant-bound user; injects scoped tenantId on the request. */
export const TenantScoped = () => SetMetadata(TENANT_SCOPED_KEY, true);
