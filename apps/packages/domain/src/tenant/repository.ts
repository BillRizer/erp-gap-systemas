import type { FeatureRecord, FeatureWithPermissions, TenantRecord } from './types';

export interface ITenantRepository {
  listTenants(): Promise<TenantRecord[]>;
  findTenantById(id: string): Promise<TenantRecord | null>;
  findTenantBySlug(slug: string): Promise<TenantRecord | null>;
  createTenant(input: { slug: string; name: string }): Promise<TenantRecord>;
  updateTenant(id: string, input: { slug?: string; name?: string }): Promise<TenantRecord>;

  listFeatures(): Promise<FeatureRecord[]>;
  findFeatureById(id: string): Promise<FeatureWithPermissions | null>;
  findFeatureBySlug(slug: string): Promise<FeatureWithPermissions | null>;
  createFeature(input: {
    slug: string;
    name: string;
    description: string | null;
    permissionKeys: string[];
  }): Promise<FeatureWithPermissions>;
  updateFeature(
    id: string,
    input: {
      slug?: string;
      name?: string;
      description?: string | null;
      permissionKeys?: string[];
    },
  ): Promise<FeatureWithPermissions>;

  getTenantFeatureIds(tenantId: string): Promise<string[]>;
  setTenantFeatures(tenantId: string, featureIds: string[]): Promise<void>;
  getTenantFeatures(tenantId: string): Promise<FeatureWithPermissions[]>;

  listTenantGroups(tenantId: string): Promise<
    {
      id: string;
      slug: string;
      name: string;
      description: string | null;
      featureIds: string[];
    }[]
  >;
  createTenantGroup(
    tenantId: string,
    input: { slug: string; name: string; description: string | null },
  ): Promise<{ id: string }>;
  updateTenantGroup(
    tenantId: string,
    groupId: string,
    input: { name?: string; description?: string | null },
  ): Promise<void>;
  setGroupFeatures(tenantId: string, groupId: string, featureIds: string[]): Promise<void>;

  listTenantUsers(tenantId: string): Promise<
    {
      id: string;
      email: string;
      fullName: string;
      approvalStatus: string;
      groupIds: string[];
    }[]
  >;
  createTenantUser(
    tenantId: string,
    input: {
      email: string;
      passwordHash: string;
      fullName: string;
      phone?: string | null;
    },
  ): Promise<{ id: string }>;
  updateTenantUser(
    tenantId: string,
    userId: string,
    input: { fullName?: string; phone?: string | null },
  ): Promise<void>;
  setUserGroups(tenantId: string, userId: string, groupIds: string[]): Promise<void>;
  getUserTenantId(userId: string): Promise<string | null>;
}
