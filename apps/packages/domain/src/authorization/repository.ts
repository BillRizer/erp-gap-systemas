import type { UserEffectivePermissions, AuthGroupSummary } from './types';

export interface PermissionRecord {
  key: string;
  description: string | null;
}

export interface PermissionGroupRecord {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  permissionKeys: string[];
}

export interface UserAccessRecord {
  userId: string;
  groups: AuthGroupSummary[];
  /** Direct permission grants (optional overrides). */
  extraPermissionKeys: string[];
}

export interface IAuthorizationRepository {
  /** Computes effective permissions from Postgres (no cache). */
  computeEffectivePermissionsFromDb(userId: string): Promise<UserEffectivePermissions>;

  listPermissionsCatalog(): Promise<PermissionRecord[]>;

  listGroups(tenantId?: string | null): Promise<PermissionGroupRecord[]>;

  createGroup(input: {
    slug: string;
    name: string;
    description: string | null;
    permissionKeys: string[];
  }): Promise<{ id: string }>;

  updateGroup(
    groupId: string,
    input: {
      name?: string;
      description?: string | null;
      permissionKeys?: string[];
    },
  ): Promise<void>;

  getUserAccess(userId: string): Promise<UserAccessRecord>;

  /**
   * Replaces group memberships and optional direct permission grants for the user.
   */
  setUserAccess(
    userId: string,
    groupIds: string[],
    extraPermissionKeys: string[],
  ): Promise<void>;

  /** Idempotent: adds membership if missing. */
  addUserToGroupBySlug(userId: string, groupSlug: string): Promise<void>;

  /** User ids that have this group (for cache invalidation). */
  findUserIdsByGroupId(groupId: string): Promise<string[]>;

  /** True if user belongs to group slug `admin`. */
  userHasAdminGroup(userId: string): Promise<boolean>;

  /** Batch: group memberships per user (empty array if none). */
  listGroupsByUserIds(userIds: string[]): Promise<{ userId: string; groups: AuthGroupSummary[] }[]>;
}
