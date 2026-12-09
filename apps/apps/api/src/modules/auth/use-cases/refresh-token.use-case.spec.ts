import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApprovalStatus } from '@repo/domain';
import { RefreshTokenUseCase } from './refresh-token.use-case';

describe('RefreshTokenUseCase', () => {
  const refreshTokensRepo = { findValidToken: vi.fn(), revokeToken: vi.fn() };
  const usersRepo = { findById: vi.fn() };
  const profilesRepo = { findByUserId: vi.fn() };
  const approvalRepo = { getByUserId: vi.fn() };
  const authzRepo = { computeEffectivePermissionsFromDb: vi.fn() };
  let useCase: RefreshTokenUseCase;

  beforeEach(() => {
    vi.clearAllMocks();
    useCase = new RefreshTokenUseCase(
      refreshTokensRepo as any,
      usersRepo as any,
      profilesRepo as any,
      approvalRepo as any,
      authzRepo as any,
    );
  });

  it('should throw INVALID_REFRESH_TOKEN when the token row is missing', async () => {
    refreshTokensRepo.findValidToken.mockResolvedValue(null);
    await expect(useCase.execute({ tokenHash: 'h' })).rejects.toThrow(
      'INVALID_REFRESH_TOKEN',
    );
  });

  it('should throw USER_NOT_FOUND when the user is gone', async () => {
    refreshTokensRepo.findValidToken.mockResolvedValue({ id: 'tok1', userId: 'u1' });
    usersRepo.findById.mockResolvedValue(null);
    await expect(useCase.execute({ tokenHash: 'h' })).rejects.toThrow(
      'USER_NOT_FOUND',
    );
    expect(refreshTokensRepo.revokeToken).toHaveBeenCalledWith('tok1');
  });

  it('should throw USER_REJECTED when the user was rejected', async () => {
    refreshTokensRepo.findValidToken.mockResolvedValue({ id: 'tok1', userId: 'u1' });
    usersRepo.findById.mockResolvedValue({ id: 'u1', email: 'a@b.com' });
    approvalRepo.getByUserId.mockResolvedValue({
      status: ApprovalStatus.Rejected,
      isSoftDeleted: false,
    });
    await expect(useCase.execute({ tokenHash: 'h' })).rejects.toThrow(
      'USER_REJECTED',
    );
  });

  it('should rotate the token and return the user on success', async () => {
    refreshTokensRepo.findValidToken.mockResolvedValue({ id: 'tok1', userId: 'u1' });
    usersRepo.findById.mockResolvedValue({ id: 'u1', email: 'a@b.com' });
    approvalRepo.getByUserId.mockResolvedValue({
      status: ApprovalStatus.Approved,
      isSoftDeleted: false,
    });
    authzRepo.computeEffectivePermissionsFromDb.mockResolvedValue({
      tenantId: 't1',
      tenantSlug: 'tenant',
      groups: [],
      permissions: [],
    });
    profilesRepo.findByUserId.mockResolvedValue({
      fullName: 'John',
      phone: null,
      theme: 'light',
    });

    const result = await useCase.execute({ tokenHash: 'h' });
    expect(result.userId).toBe('u1');
    expect(result.user.email).toBe('a@b.com');
    expect(refreshTokensRepo.revokeToken).toHaveBeenCalledWith('tok1');
  });
});
