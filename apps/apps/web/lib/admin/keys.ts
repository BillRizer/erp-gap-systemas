export const adminKeys = {
  all: ['admin'] as const,
  users: () => [...adminKeys.all, 'users'] as const,
  user: (id: string) => [...adminKeys.all, 'user', id] as const,
  tenants: () => [...adminKeys.all, 'tenants'] as const,
  features: () => [...adminKeys.all, 'features'] as const,
  tenantFeatures: (tenantId: string) =>
    [...adminKeys.all, 'tenant-features', tenantId] as const,
  permissions: () => [...adminKeys.all, 'permissions'] as const,
  groups: () => [...adminKeys.all, 'groups'] as const,
};
