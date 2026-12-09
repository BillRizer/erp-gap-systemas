/** Canonical permission keys: feature.resource.action */
export const PERMISSION_KEYS = [
  'admin.access.manage',
  'admin.users.read',
  'admin.users.write',
  'admin.tenants.read',
  'admin.tenants.write',
  'admin.features.read',
  'admin.features.write',
  'tenant.users.read',
  'tenant.users.write',
  'tenant.groups.read',
  'tenant.groups.write',
  'example.items.read',
  'example.items.write',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];
