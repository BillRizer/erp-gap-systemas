import * as bcrypt from 'bcrypt';
import type { IUsersRepository } from '@repo/domain';

const BCRYPT_ROUNDS = 12;

export interface ResetPasswordInput {
  userId: string;
  newPassword: string;
}

export class ResetPasswordUseCase {
  constructor(private readonly usersRepo: IUsersRepository) {}

  async execute(input: ResetPasswordInput): Promise<void> {
    const user = await this.usersRepo.findById(input.userId);
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }
    const newHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await this.usersRepo.updatePasswordHash(input.userId, newHash);
  }
}
