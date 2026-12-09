import * as bcrypt from 'bcrypt';
import type { IUsersRepository } from '@repo/domain';

const BCRYPT_ROUNDS = 12;

export interface UpdatePasswordInput {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

export class UpdatePasswordUseCase {
  constructor(private readonly usersRepo: IUsersRepository) {}

  async execute(input: UpdatePasswordInput): Promise<void> {
    const user = await this.usersRepo.findById(input.userId);
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }
    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new Error('INVALID_CURRENT_PASSWORD');
    }
    const newHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await this.usersRepo.updatePasswordHash(input.userId, newHash);
  }
}
