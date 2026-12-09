import type { IUsersRepository, IUserApprovalStatusRepository } from '@repo/domain';
import { ApprovalStatus } from '@repo/domain';

export interface RequestMagicLinkInput {
  email: string;
}

export interface RequestMagicLinkResult {
  userId: string;
  email: string;
}

export class RequestMagicLinkUseCase {
  constructor(
    private readonly usersRepo: IUsersRepository,
    private readonly approvalRepo: IUserApprovalStatusRepository,
  ) {}

  async execute(input: RequestMagicLinkInput): Promise<RequestMagicLinkResult> {
    const user = await this.usersRepo.findByEmail(input.email);
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }
    const statusRow = await this.approvalRepo.getByUserId(user.id);
    if (!statusRow || statusRow.isSoftDeleted) {
      throw new Error('USER_NOT_APPROVED');
    }
    if (statusRow.status !== ApprovalStatus.Approved) {
      throw new Error('USER_NOT_APPROVED');
    }
    return { userId: user.id, email: user.email };
  }
}
