import * as bcrypt from 'bcrypt';
import type {
  IUsersRepository,
  CreateUserWithProfileInput,
} from '@repo/domain';
import { ApprovalStatus } from '@repo/domain';

const BCRYPT_ROUNDS = 12;

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  phone?: string | null;
}

export class SignUpUseCase {
  constructor(private readonly usersRepo: IUsersRepository) {}

  async execute(input: SignUpInput): Promise<void> {
    const normalizedEmail = input.email.toLowerCase().trim();
    if (normalizedEmail.includes('+')) {
      throw new Error('EMAIL_ALIAS_NOT_ALLOWED');
    }
    const existing = await this.usersRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new Error('EMAIL_ALREADY_EXISTS');
    }
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const data: CreateUserWithProfileInput = {
      email: normalizedEmail,
      passwordHash,
      fullName: input.fullName,
      phone: input.phone ?? null,
      approvalStatus: ApprovalStatus.Pending,
    };
    await this.usersRepo.createUserWithProfileAndStatus(data);
  }
}
