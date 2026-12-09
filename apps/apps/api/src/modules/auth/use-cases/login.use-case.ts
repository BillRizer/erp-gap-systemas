import * as bcrypt from 'bcrypt';
import type {
  IUsersRepository,
  IProfilesRepository,
  IUserApprovalStatusRepository,
  IAuthorizationRepository,
  UserWithProfile,
} from '@repo/domain';
import { ApprovalStatus } from '@repo/domain';

export interface LoginInput {
  email: string;
  password: string;
}

export class LoginUseCase {
  constructor(
    private readonly usersRepo: IUsersRepository,
    private readonly profilesRepo: IProfilesRepository,
    private readonly approvalRepo: IUserApprovalStatusRepository,
    private readonly authzRepo: IAuthorizationRepository,
  ) {}

  async execute(input: LoginInput): Promise<UserWithProfile> {
    const user = await this.usersRepo.findByEmail(input.email);
    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }
    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new Error('INVALID_CREDENTIALS');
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
    const result: UserWithProfile = {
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
    return result;
  }
}
