import type { ApprovalStatus } from './enums';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  tenantId: string | null;
}

export interface ProfileRecord {
  id: string;
  userId: string;
  fullName: string;
  phone: string | null;
  phoneValidatedAt: Date | null;
  theme: Record<string, unknown> | null;
  brandImage: string | null;
  profileImage: string | null;
  companyWebsite: string | null;
  companyName: string | null;
  companySlogan: string | null;
}

export interface CreateUserWithProfileInput {
  email: string;
  passwordHash: string;
  fullName: string;
  phone?: string | null;
  approvalStatus: ApprovalStatus;
  tenantId?: string | null;
}

export interface IUsersRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  findByNormalizedPhone(phone: string): Promise<UserRecord | null>;
  findSingleUserByEmailAndPhone(
    email: string,
    phone: string,
  ): Promise<UserRecord | null>;
  create(data: { email: string; passwordHash: string }): Promise<UserRecord>;
  createUserWithProfileAndStatus(data: CreateUserWithProfileInput): Promise<UserRecord>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
}

export interface IProfilesRepository {
  create(data: {
    userId: string;
    fullName: string;
    phone?: string | null;
  }): Promise<ProfileRecord>;
  findByUserId(userId: string): Promise<ProfileRecord | null>;
  setPhoneValidatedAt(userId: string, at: Date): Promise<void>;
  updateProfile(userId: string, data: {
    fullName?: string;
    phone?: string | null;
    companyWebsite?: string | null;
    companyName?: string | null;
    companySlogan?: string | null;
  }): Promise<void>;
  updateBrandImage(userId: string, url: string): Promise<void>;
  updateProfileImage(userId: string, url: string): Promise<void>;
}

export interface IUserApprovalStatusRepository {
  /** When the row is soft-deleted, `isSoftDeleted` is true (auth must deny). */
  getByUserId(
    userId: string,
  ): Promise<{ status: ApprovalStatus; isSoftDeleted?: boolean } | null>;
  create(userId: string, status: ApprovalStatus): Promise<void>;
  updateStatus(
    userId: string,
    status: ApprovalStatus,
    opts?: { reviewedBy?: string; rejectionReason?: string | null }
  ): Promise<void>;
}

export interface IRefreshTokensRepository {
  saveToken(params: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  findValidToken(tokenHash: string): Promise<{ userId: string; id: string } | null>;
  revokeToken(id: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
}

export interface IMagicLinkTokensRepository {
  save(params: { tokenHash: string; userId: string; ttlSeconds: number }): Promise<void>;
  findAndConsume(tokenHash: string): Promise<string | null>;
  deleteByUserId(userId: string): Promise<void>;
}

export interface IPasswordResetTokensRepository {
  save(params: { tokenHash: string; userId: string; ttlSeconds: number }): Promise<void>;
  findAndConsume(tokenHash: string): Promise<string | null>;
  deleteByUserId(userId: string): Promise<void>;
}
