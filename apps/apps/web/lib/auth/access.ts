import type { UserWithProfile } from "@/lib/api/types";

/** Membro do grupo global `admin` (acesso total na UI). */
export function isAdminGroup(user: UserWithProfile | null | undefined): boolean {
  return user?.groups?.some((g) => g.slug === "admin") ?? false;
}

export function hasPermission(
  user: UserWithProfile | null | undefined,
  permission: string,
): boolean {
  if (!user) return false;
  if (isAdminGroup(user)) return true;
  return user.permissions?.includes(permission) ?? false;
}

export function canAccessAdmin(user: UserWithProfile | null | undefined): boolean {
  if (!user) return false;
  if (isAdminGroup(user)) return true;
  return user.permissions?.some((p) => p.startsWith("admin.")) ?? false;
}

export function canAccessAdminUsers(user: UserWithProfile | null | undefined): boolean {
  return hasPermission(user, "admin.users.read");
}

export function canAccessAdminTenants(user: UserWithProfile | null | undefined): boolean {
  return hasPermission(user, "admin.tenants.read");
}

export function canAccessAdminAccess(user: UserWithProfile | null | undefined): boolean {
  return hasPermission(user, "admin.access.manage");
}

export function canAccessAdminMailTest(user: UserWithProfile | null | undefined): boolean {
  return hasPermission(user, "admin.users.write");
}

export function canAccessTenantUsers(
  user: UserWithProfile | null | undefined,
): boolean {
  return hasPermission(user, "tenant.users.read");
}

export function canAccessTenantGroups(
  user: UserWithProfile | null | undefined,
): boolean {
  return hasPermission(user, "tenant.groups.read");
}

/** Management of users and groups within the tenant (manager). */
export function canAccessTenantManagement(
  user: UserWithProfile | null | undefined,
): boolean {
  if (!user?.tenantId) return false;
  return canAccessTenantUsers(user) || canAccessTenantGroups(user);
}
