import type { IUsersRepository } from '@repo/domain';

export interface RequestPasswordResetInput {
  email: string;
}

export interface RequestPasswordResetResult {
  userId: string;
  email: string;
}

export class RequestPasswordResetUseCase {
  constructor(private readonly usersRepo: IUsersRepository) {}

  async execute(input: RequestPasswordResetInput): Promise<RequestPasswordResetResult> {
    const user = await this.usersRepo.findByEmail(input.email);
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }
    return { userId: user.id, email: user.email };
  }
}
