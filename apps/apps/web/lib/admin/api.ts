import { apiJson } from '@/lib/api/client';
import type { ApprovalStatus, AuthGroupSummary } from '@/lib/api/types';
import type {
  FeatureRecord,
  FeatureWithPermissions,
  TenantRecord,
} from '@/lib/tenant/api';

export interface AdminUserListItem {
  id: string;
  email: string;
  fullName: string;
  approvalStatus: ApprovalStatus;
  tenantId: string | null;
  tenantSlug: string | null;
  groupIds: string[];
}

export interface UserAccessRecord {
  userId: string;
  groups: AuthGroupSummary[];
  extraPermissionKeys: string[];
}

export interface AdminUserDetail extends AdminUserListItem {
  phone: string | null;
  createdAt: string;
  access: UserAccessRecord;
}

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

export function listAdminUsers() {
  return apiJson<AdminUserListItem[]>('/admin/users');
}

export function getAdminUser(id: string) {
  return apiJson<AdminUserDetail>(`/admin/users/${id}`);
}

export function createAdminUser(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string | null;
  tenantId?: string | null;
  approvalStatus?: ApprovalStatus;
}) {
  return apiJson<{ id: string }>('/admin/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateAdminUser(
  id: string,
  input: {
    fullName?: string;
    phone?: string | null;
    tenantId?: string | null;
  },
) {
  return apiJson<void>(`/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function updateAdminUserApproval(
  id: string,
  input: { status: ApprovalStatus; reason?: string },
) {
  return apiJson<void>(`/admin/users/${id}/approval`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function resetAdminUserPassword(id: string, password: string) {
  return apiJson<void>(`/admin/users/${id}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function deleteAdminUser(id: string) {
  return apiJson<void>(`/admin/users/${id}`, { method: 'DELETE' });
}

export function setAdminUserAccess(
  id: string,
  input: { groupIds: string[]; extraPermissionKeys: string[] },
) {
  return apiJson<UserAccessRecord>(`/admin/users/${id}/access`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function listPermissionCatalog() {
  return apiJson<PermissionRecord[]>('/admin/access/permissions');
}

export function listGlobalGroups() {
  return apiJson<PermissionGroupRecord[]>('/admin/access/groups');
}

export function createGlobalGroup(input: {
  slug: string;
  name: string;
  description?: string | null;
  permissionKeys: string[];
}) {
  return apiJson<{ id: string }>('/admin/access/groups', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateGlobalGroup(
  id: string,
  input: {
    name?: string;
    description?: string | null;
    permissionKeys?: string[];
  },
) {
  return apiJson<PermissionGroupRecord>(`/admin/access/groups/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export {
  listTenants,
  createTenant,
  updateTenant,
  listFeatures,
  getTenantFeatures,
  setTenantFeatures,
} from '@/lib/tenant/api';

export type { TenantRecord, FeatureRecord, FeatureWithPermissions };

export interface MailTemplateOption {
  id: string;
  label: string;
}

export interface SendTestEmailResult {
  jobId: string;
}

export function listMailTestTemplates() {
  return apiJson<MailTemplateOption[]>('/admin/mail/templates');
}

export function sendTestEmail(input: {
  to: string;
  kind: 'template' | 'plain';
  template?: string;
  subject?: string;
  body?: string;
}) {
  return apiJson<SendTestEmailResult>('/admin/mail/test', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
