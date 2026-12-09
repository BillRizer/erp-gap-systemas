import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApprovalStatus } from '@repo/domain';
import { LoginUseCase } from './login.use-case';

vi.mock('bcrypt', () => ({
  compare: vi.fn(),
}));

import * as bcrypt from 'bcrypt';

describe('LoginUseCase', () => {
  const usersRepo = { findByEmail: vi.fn() };
  const profilesRepo = { findByUserId: vi.fn() };
  const approvalRepo = { getByUserId: vi.fn() };
  const authzRepo = { computeEffectivePermissionsFromDb: vi.fn() };
  let useCase: LoginUseCase;

  const profile = {
    fullName: 'John',
    phone: null,
    theme: 'light',
    brandImage: null,
    profileImage: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useCase = new LoginUseCase(
      usersRepo as any,
      profilesRepo as any,
      approvalRepo as any,
      authzRepo as any,
    );
  });

  it('should throw INVALID_CREDENTIALS when the user is missing', async () => {
    usersRepo.findByEmail.mockResolvedValue(null);
    await expect(
      useCase.execute({ email: 'a@b.com', password: 'p' }),
    ).rejects.toThrow('INVALID_CREDENTIALS');
  });

  it('should throw INVALID_CREDENTIALS when the password mismatches', async () => {
    usersRepo.findByEmail.mockResolvedValue({ id: 'u1', passwordHash: 'h' });
    (bcrypt.compare as any).mockResolvedValue(false);
    await expect(
      useCase.execute({ email: 'a@b.com', password: 'p' }),
    ).rejects.toThrow('INVALID_CREDENTIALS');
  });

  it('should throw USER_ACCOUNT_DISABLED when status row is missing', async () => {
    usersRepo.findByEmail.mockResolvedValue({ id: 'u1', passwordHash: 'h' });
    (bcrypt.compare as any).mockResolvedValue(true);
    approvalRepo.getByUserId.mockResolvedValue(null);
    await expect(
      useCase.execute({ email: 'a@b.com', password: 'p' }),
    ).rejects.toThrow('USER_ACCOUNT_DISABLED');
  });

  it('should throw USER_REJECTED when the user was rejected', async () => {
    usersRepo.findByEmail.mockResolvedValue({ id: 'u1', passwordHash: 'h' });
    (bcrypt.compare as any).mockResolvedValue(true);
    approvalRepo.getByUserId.mockResolvedValue({
      status: ApprovalStatus.Rejected,
      isSoftDeleted: false,
    });
    await expect(
      useCase.execute({ email: 'a@b.com', password: 'p' }),
    ).rejects.toThrow('USER_REJECTED');
  });

  it('should throw PROFILE_NOT_FOUND when no profile exists', async () => {
    usersRepo.findByEmail.mockResolvedValue({ id: 'u1', passwordHash: 'h' });
    (bcrypt.compare as any).mockResolvedValue(true);
    approvalRepo.getByUserId.mockResolvedValue({
      status: ApprovalStatus.Approved,
      isSoftDeleted: false,
    });
    authzRepo.computeEffectivePermissionsFromDb.mockResolvedValue({
      tenantId: null,
      tenantSlug: null,
      groups: [],
      permissions: [],
    });
    profilesRepo.findByUserId.mockResolvedValue(null);
    await expect(
      useCase.execute({ email: 'a@b.com', password: 'p' }),
    ).rejects.toThrow('PROFILE_NOT_FOUND');
  });

  it('should return the user with profile on success', async () => {
    usersRepo.findByEmail.mockResolvedValue({
      id: 'u1',
      email: 'a@b.com',
      passwordHash: 'h',
    });
    (bcrypt.compare as any).mockResolvedValue(true);
    approvalRepo.getByUserId.mockResolvedValue({
      status: ApprovalStatus.Approved,
      isSoftDeleted: false,
    });
    authzRepo.computeEffectivePermissionsFromDb.mockResolvedValue({
      tenantId: 't1',
      tenantSlug: 'tenant',
      groups: ['g1'],
      permissions: ['p1'],
    });
    profilesRepo.findByUserId.mockResolvedValue(profile);

    const result = await useCase.execute({ email: 'a@b.com', password: 'p' });
    expect(result.id).toBe('u1');
    expect(result.tenantId).toBe('t1');
    expect(result.profile.fullName).toBe('John');
  });
});
