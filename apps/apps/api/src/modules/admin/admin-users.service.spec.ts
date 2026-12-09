import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ApprovalStatus } from '@repo/domain';
import { AdminUsersService } from './admin-users.service';

vi.mock('bcrypt', () => ({
  hash: vi.fn().mockResolvedValue('hashed'),
}));

const listQuery = { page: 1, size: 20 } as any;

describe('AdminUsersService', () => {
  const adminUsersRepo = {
    listUsers: vi.fn(),
    getUserById: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    userExists: vi.fn(),
    updatePasswordHash: vi.fn(),
    softDeleteUser: vi.fn(),
    getTenantScopedGroupIdsForUser: vi.fn(),
  };
  const approvalRepo = { updateStatus: vi.fn() };
  const authorizationService = { invalidateForUser: vi.fn() };
  const authorizationRepo = { getUserAccess: vi.fn(), setUserAccess: vi.fn() };
  const tenantsRepo = { findTenantById: vi.fn() };
  let service: AdminUsersService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AdminUsersService(
      adminUsersRepo as any,
      approvalRepo as any,
      authorizationService as any,
      authorizationRepo as any,
      tenantsRepo as any,
    );
  });

  describe('listUsers', () => {
    it('should return a paginated response', async () => {
      adminUsersRepo.listUsers.mockResolvedValue([{ id: '1', email: 'a@b.com', fullName: 'A' }]);
      const result = await service.listUsers(listQuery);
      expect(result.data).toHaveLength(1);
      expect(result.meta.totalItems).toBe(1);
    });
  });

  describe('getUser', () => {
    it('should throw NotFoundException when missing', async () => {
      adminUsersRepo.getUserById.mockResolvedValue(null);
      await expect(service.getUser('1')).rejects.toThrow(NotFoundException);
    });

    it('should merge user with access', async () => {
      adminUsersRepo.getUserById.mockResolvedValue({ id: '1' });
      authorizationRepo.getUserAccess.mockResolvedValue({ groupIds: [] });
      const result = await service.getUser('1');
      expect(result).toEqual({ id: '1', access: { groupIds: [] } });
    });
  });

  describe('createUser', () => {
    it('should throw NotFoundException when tenant missing', async () => {
      tenantsRepo.findTenantById.mockResolvedValue(null);
      await expect(
        service.createUser({ email: 'a@b.com', password: 'p', fullName: 'A', tenantId: 't1' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should hash the password and default approval to Approved', async () => {
      adminUsersRepo.createUser.mockResolvedValue({ id: 'u1' });
      const result = await service.createUser({ email: 'a@b.com', password: 'p', fullName: 'A' });
      expect(result).toEqual({ id: 'u1' });
      expect(adminUsersRepo.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          passwordHash: 'hashed',
          approvalStatus: ApprovalStatus.Approved,
        }),
      );
    });

    it('should map duplicate errors to ConflictException', async () => {
      adminUsersRepo.createUser.mockRejectedValue(new Error('duplicate key'));
      await expect(
        service.createUser({ email: 'a@b.com', password: 'p', fullName: 'A' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateUser', () => {
    it('should map USER_NOT_FOUND to NotFoundException', async () => {
      adminUsersRepo.updateUser.mockRejectedValue(new Error('USER_NOT_FOUND'));
      await expect(service.updateUser('1', { fullName: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should invalidate the cache when tenant changes', async () => {
      adminUsersRepo.updateUser.mockResolvedValue(undefined);
      await service.updateUser('1', { tenantId: 't1' });
      expect(authorizationService.invalidateForUser).toHaveBeenCalledWith('1');
    });
  });

  describe('updateApprovalStatus', () => {
    it('should throw NotFoundException when user is missing', async () => {
      adminUsersRepo.userExists.mockResolvedValue(false);
      await expect(
        service.updateApprovalStatus('1', ApprovalStatus.Approved, 'admin'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should delegate to the approval repo on success', async () => {
      adminUsersRepo.userExists.mockResolvedValue(true);
      await service.updateApprovalStatus('1', ApprovalStatus.Approved, 'admin', 'ok');
      expect(approvalRepo.updateStatus).toHaveBeenCalledWith('1', ApprovalStatus.Approved, {
        reviewedBy: 'admin',
        rejectionReason: 'ok',
      });
    });
  });

  describe('softDeleteUser', () => {
    it('should map USER_NOT_FOUND to NotFoundException', async () => {
      adminUsersRepo.softDeleteUser.mockRejectedValue(new Error('USER_NOT_FOUND'));
      await expect(service.softDeleteUser('1')).rejects.toThrow(NotFoundException);
    });

    it('should invalidate the cache on success', async () => {
      adminUsersRepo.softDeleteUser.mockResolvedValue(undefined);
      await service.softDeleteUser('1');
      expect(authorizationService.invalidateForUser).toHaveBeenCalledWith('1');
    });
  });

  describe('setUserAccess', () => {
    it('should throw NotFoundException when user is missing', async () => {
      adminUsersRepo.userExists.mockResolvedValue(false);
      await expect(service.setUserAccess('1', ['g1'], [])).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should merge tenant-scoped groups and map invalid group ids to ConflictException', async () => {
      adminUsersRepo.userExists.mockResolvedValue(true);
      adminUsersRepo.getTenantScopedGroupIdsForUser.mockResolvedValue(['tg1']);
      authorizationRepo.setUserAccess.mockRejectedValue(
        new Error('INVALID_PERMISSION_GROUP_IDS'),
      );
      await expect(service.setUserAccess('1', ['g1'], [])).rejects.toThrow(
        ConflictException,
      );
      expect(authorizationRepo.setUserAccess).toHaveBeenCalledWith('1', ['tg1', 'g1'], []);
    });

    it('should return the refreshed access on success', async () => {
      adminUsersRepo.userExists.mockResolvedValue(true);
      adminUsersRepo.getTenantScopedGroupIdsForUser.mockResolvedValue([]);
      authorizationRepo.setUserAccess.mockResolvedValue(undefined);
      authorizationRepo.getUserAccess.mockResolvedValue({ groupIds: ['g1'] });
      const result = await service.setUserAccess('1', ['g1'], []);
      expect(result).toEqual({ groupIds: ['g1'] });
      expect(authorizationService.invalidateForUser).toHaveBeenCalledWith('1');
    });
  });
});
