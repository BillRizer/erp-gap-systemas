/**
 * Types for the in-house authentication API (NestJS).
 * Aligned with the backend (auth.controller, domain UserWithProfile).
 */

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface AuthGroupSummary {
  id: string;
  slug: string;
  name: string;
}

export interface UserWithProfile {
  id: string;
  email: string;
  tenantId: string | null;
  tenantSlug: string | null;
  approvalStatus: ApprovalStatus;
  groups: AuthGroupSummary[];
  permissions: string[];
  profile: {
    fullName: string;
    phone: string | null;
    theme: Record<string, unknown> | null;
    brandImage: string | null;
    profileImage: string | null;
    companyWebsite: string | null;
    companyName: string | null;
    companySlogan: string | null;
  };
}

export interface SignUpDto {
  email: string;
  password: string;
  fullName: string;
  phone?: string | null;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface UpdatePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export interface AuthApiError {
  statusCode: number;
  message: string;
}

/**
 * Pagination contract shared with the API (see pagination-conventions rule).
 * Mirrors the backend `PaginationMeta` / `PaginatedResponse<T>` shape exactly.
 */
export interface PaginationMeta {
  currentPage: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ListParams {
  q?: string;
  page?: number;
  size?: number;
  /** `field,asc|desc` */
  sort?: string;
}
