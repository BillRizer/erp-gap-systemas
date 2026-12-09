import { MODULES, permissionKeysFor } from '../erp/registry';
/**
 * RBAC permission keys — extend when adding features.
 */
export interface PermissionCatalogEntry {
  key: string;
  description: string | null;
}

export const PERMISSION_CATALOG: readonly PermissionCatalogEntry[] = [
  { key: 'admin.access.manage', description: 'Manage access groups and user overrides' },
  { key: 'admin.users.read', description: 'List and inspect users' },
  { key: 'admin.users.write', description: 'Approve, suspend, soft-delete, reset password' },
  { key: 'admin.tenants.read', description: 'List and inspect tenants' },
  { key: 'admin.tenants.write', description: 'Create, update, and delete tenants' },
  { key: 'admin.features.read', description: 'List feature catalog and tenant entitlements' },
  { key: 'admin.features.write', description: 'Manage feature catalog and tenant entitlements' },
  { key: 'tenant.users.read', description: 'List users within own tenant' },
  { key: 'tenant.users.write', description: 'Create and update users within own tenant' },
  { key: 'tenant.groups.read', description: 'List permission groups within own tenant' },
  { key: 'tenant.groups.write', description: 'Manage groups and feature assignments within own tenant' },
  { key: 'example.items.read', description: 'Read example items' },
  { key: 'example.items.write', description: 'Create/update/delete example items' },
] as const;


const ERP_PERMISSIONS: PermissionCatalogEntry[] = MODULES.flatMap((m) =>
  permissionKeysFor(m.slug).map((key) => ({ key, description: `${m.name}: ${key.endsWith('.read') ? 'consultar' : 'criar, editar e excluir'}` })),
);

const keysSet = new Set([...PERMISSION_CATALOG, ...ERP_PERMISSIONS].map((e) => e.key));

export function filterKnownPermissionKeys(keys: string[]): string[] {
  return keys.filter((k) => keysSet.has(k));
}

export function assertKnownPermissionKeys(keys: string[]): void {
  const missing = keys.filter((k) => !keysSet.has(k));
  if (missing.length > 0) {
    throw new Error(`UNKNOWN_PERMISSION_KEYS:${missing.join(',')}`);
  }
}

export function listPermissionCatalogSorted(): PermissionCatalogEntry[] {
  return [...PERMISSION_CATALOG, ...ERP_PERMISSIONS].sort((a, b) => a.key.localeCompare(b.key));
}
