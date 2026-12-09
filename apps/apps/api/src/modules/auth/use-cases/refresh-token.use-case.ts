import type {
  IRefreshTokensRepository,
  IUsersRepository,
  IProfilesRepository,
  IUserApprovalStatusRepository,
  IAuthorizationRepository,
  UserWithProfile,
} from '@repo/domain';
import { ApprovalStatus } from '@repo/domain';

export interface RefreshTokenInput {
  tokenHash: string;
}

export interface RefreshTokenResult {
  userId: string;
  user: UserWithProfile;
}

export class RefreshTokenUseCase {
  constructor(
    private readonly refreshTokensRepo: IRefreshTokensRepository,
    private readonly usersRepo: IUsersRepository,
    private readonly profilesRepo: IProfilesRepository,
    private readonly approvalRepo: IUserApprovalStatusRepository,
    private readonly authzRepo: IAuthorizationRepository,
  ) {}

  async execute(input: RefreshTokenInput): Promise<RefreshTokenResult> {
    const tokenRow = await this.refreshTokensRepo.findValidToken(input.tokenHash);
    if (!tokenRow) {
      throw new Error('INVALID_REFRESH_TOKEN');
    }
    await this.refreshTokensRepo.revokeToken(tokenRow.id);
    const user = await this.usersRepo.findById(tokenRow.userId);
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }
    const statusRow = await this.approvalRepo.getByUserId(user.id);
    if (!statusRow || statusRow.isSoftDeleted) {
      throw new Error('USER_ACCOUNT_DISABLED');
    }
    const status = statusRow.status;
    if (status === ApprovalStatus.Rejected) {
      throw new Error('USER_REJECTED');
    }
    const eff = await this.authzRepo.computeEffectivePermissionsFromDb(user.id);
    const profile = await this.profilesRepo.findByUserId(user.id);
    if (!profile) {
      throw new Error('PROFILE_NOT_FOUND');
    }
    const userWithProfile: UserWithProfile = {
      id: user.id,
      email: user.email,
      tenantId: eff.tenantId,
      tenantSlug: eff.tenantSlug,
      approvalStatus: status,
      groups: eff.groups,
      permissions: eff.permissions,
      profile: {
        fullName: profile.fullName,
        phone: profile.phone,
        theme: profile.theme,
        brandImage: profile.brandImage ?? null,
        profileImage: profile.profileImage ?? null,
        companyWebsite: profile.companyWebsite ?? null,
        companyName: profile.companyName ?? null,
        companySlogan: profile.companySlogan ?? null,
      },
    };
    return { userId: user.id, user: userWithProfile };
  }
}
