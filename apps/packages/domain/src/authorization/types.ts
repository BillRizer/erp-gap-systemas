export interface AuthGroupSummary {
  id: string;
  slug: string;
  name: string;
}

/** Effective authorization snapshot (cache + API contract). */
export interface UserEffectivePermissions {
  groups: AuthGroupSummary[];
  permissions: string[];
  tenantId: string | null;
  tenantSlug: string | null;
  computedAt: string;
  version: number;
}

/**
 * JWT access token claims (no permissions — effective authz loaded per request).
 */
export interface JwtUserClaims {
  sub: string;
  email: string;
  approvalStatus: string;
  tenantId: string | null;
}

/** Populated on the request after JWT + authorization load. */
export interface AuthenticatedUser extends JwtUserClaims {
  permissions: string[];
  groupSlugs: string[];
  groups: AuthGroupSummary[];
  tenantSlug: string | null;
}
