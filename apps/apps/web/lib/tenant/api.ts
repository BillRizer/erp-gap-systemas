import { apiJson } from '@/lib/api/client';

export interface TenantRecord {
  id: string;
  slug: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureRecord {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureWithPermissions extends FeatureRecord {
  permissionKeys: string[];
}

export function listTenants(): Promise<TenantRecord[]> {
  return listAll<TenantRecord>('/admin/tenants');
}

export function createTenant(input: {
  slug: string;
  name: string;
}): Promise<TenantRecord> {
  return apiJson<TenantRecord>('/admin/tenants', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateTenant(
  id: string,
  input: { slug?: string; name?: string },
): Promise<TenantRecord> {
  return apiJson<TenantRecord>(`/admin/tenants/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function listFeatures(): Promise<FeatureRecord[]> {
  return listAll<FeatureRecord>('/admin/features');
}

export function getTenantFeatures(tenantId: string): Promise<FeatureWithPermissions[]> {
  return listAll<FeatureWithPermissions>(`/admin/tenants/${tenantId}/features`);
}

export function setTenantFeatures(
  tenantId: string,
  featureIds: string[],
): Promise<FeatureWithPermissions[]> {
  return apiJson<FeatureWithPermissions[]>(`/admin/tenants/${tenantId}/features`, {
    method: 'PUT',
    body: JSON.stringify({ featureIds }),
  });
}

/** Os endpoints de listagem são paginados ({ data, meta }); aceita também array puro. */
async function listAll<T>(path: string): Promise<T[]> {
  const results: T[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const body = await apiJson<T[] | { data: T[]; meta: { totalPages: number } }>(`${path}?size=100&page=${page}`);
    if (Array.isArray(body)) return body;
    results.push(...body.data);
    totalPages = body.meta.totalPages;
    page++;
  } while (page <= totalPages);
  return results;
}

export function listTenantUsers(): Promise<TenantUserListItem[]> {
  return listAll<TenantUserListItem>('/tenant/users');
}

export function listTenantGroups(): Promise<TenantGroupListItem[]> {
  return listAll<TenantGroupListItem>('/tenant/groups');
}

export function listAvailableTenantFeatures(): Promise<FeatureWithPermissions[]> {
  return listAll<FeatureWithPermissions>('/tenant/features');
}

export interface TenantUserListItem {
  id: string;
  email: string;
  fullName: string;
  approvalStatus: string;
  groupIds: string[];
}

export interface TenantGroupListItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  featureIds: string[];
}

export function createTenantUser(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string | null;
}): Promise<{ id: string }> {
  return apiJson<{ id: string }>('/tenant/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateTenantUser(
  id: string,
  input: { fullName?: string; phone?: string | null },
): Promise<void> {
  return apiJson<void>(`/tenant/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function setTenantUserGroups(
  userId: string,
  groupIds: string[],
): Promise<{ ok: boolean }> {
  return apiJson<{ ok: boolean }>(`/tenant/users/${userId}/groups`, {
    method: 'PUT',
    body: JSON.stringify({ groupIds }),
  });
}

export function createTenantGroup(input: {
  slug: string;
  name: string;
  description?: string | null;
}): Promise<{ id: string }> {
  return apiJson<{ id: string }>('/tenant/groups', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateTenantGroup(
  id: string,
  input: { name?: string; description?: string | null },
): Promise<void> {
  return apiJson<void>(`/tenant/groups/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function setTenantGroupFeatures(
  groupId: string,
  featureIds: string[],
): Promise<{ ok: boolean }> {
  return apiJson<{ ok: boolean }>(`/tenant/groups/${groupId}/features`, {
    method: 'PUT',
    body: JSON.stringify({ featureIds }),
  });
}
