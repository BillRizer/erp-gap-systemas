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
