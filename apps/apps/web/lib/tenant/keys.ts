export const tenantKeys = {
  all: ['tenant'] as const,
  users: () => [...tenantKeys.all, 'users'] as const,
  groups: () => [...tenantKeys.all, 'groups'] as const,
  features: () => [...tenantKeys.all, 'features'] as const,
};
