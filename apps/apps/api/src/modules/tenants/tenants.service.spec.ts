import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { TenantsService } from './tenants.service';

vi.mock('bcrypt', () => ({
  hash: vi.fn().mockResolvedValue('hashed'),
}));

const listQuery = { page: 1, size: 20 } as any;

describe('TenantsService', () => {
  const tenantsRepo = {
    listTenants: vi.fn(),
    findTenantBySlug: vi.fn(),
    findTenantById: vi.fn(),
    createTenant: vi.fn(),
    updateTenant: vi.fn(),
    getTenantFeatures: vi.fn(),
    setTenantFeatures: vi.fn(),
    listFeatures: vi.fn(),
    listTenantUsers: vi.fn(),
    createTenantUser: vi.fn(),
    updateTenantUser: vi.fn(),
    setUserGroups: vi.fn(),
    listTenantGroups: vi.fn(),
    createTenantGroup: vi.fn(),
    updateTenantGroup: vi.fn(),
    setGroupFeatures: vi.fn(),
    setTenantAdmin: vi.fn(),
  };
  const authorizationService = {
    invalidateForUser: vi.fn(),
    invalidateForUsers: vi.fn(),
    invalidateForGroup: vi.fn(),
  };
  const authorizationRepo = {};
  let service: TenantsService;

  beforeEach(() => {
    vi.clearAllMocks();
    tenantsRepo.findTenantById.mockResolvedValue({ id: 't1' });
    service = new TenantsService(
      tenantsRepo as any,
      authorizationService as any,
      authorizationRepo as any,
    );
  });

  describe('listTenants', () => {
    it('should return a paginated response', async () => {
      tenantsRepo.listTenants.mockResolvedValue([
        { id: '1', slug: 'a', name: 'A' },
        { id: '2', slug: 'b', name: 'B' },
      ]);
      const result = await service.listTenants(listQuery);
      expect(result.data).toHaveLength(2);
      expect(result.meta).toEqual({
        currentPage: 1,
        perPage: 20,
        totalItems: 2,
        totalPages: 1,
      });
    });
  });

  describe('createTenant', () => {
    it('should throw ConflictException when slug exists', async () => {
      tenantsRepo.findTenantBySlug.mockResolvedValue({ id: '1' });
      await expect(
        service.createTenant({ slug: 'a', name: 'A' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should create the tenant when slug is free', async () => {
      tenantsRepo.findTenantBySlug.mockResolvedValue(null);
      tenantsRepo.createTenant.mockResolvedValue({ id: '1' });
      const result = await service.createTenant({ slug: 'a', name: 'A' });
      expect(result).toEqual({ id: '1' });
    });
  });

  describe('updateTenant', () => {
    it('should throw NotFoundException when tenant is missing', async () => {
      tenantsRepo.findTenantById.mockResolvedValue(null);
      await expect(service.updateTenant('1', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when new slug clashes', async () => {
      tenantsRepo.findTenantById.mockResolvedValue({ id: '1', slug: 'a' });
      tenantsRepo.findTenantBySlug.mockResolvedValue({ id: '2' });
      await expect(service.updateTenant('1', { slug: 'b' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('should update when valid', async () => {
      tenantsRepo.findTenantById.mockResolvedValue({ id: '1', slug: 'a' });
      tenantsRepo.updateTenant.mockResolvedValue({ id: '1', slug: 'a', name: 'X' });
      const result = await service.updateTenant('1', { name: 'X' });
      expect(result.name).toBe('X');
    });
  });

  describe('setTenantFeatures', () => {
    it('should throw NotFoundException when tenant is missing', async () => {
      tenantsRepo.findTenantById.mockResolvedValue(null);
      await expect(service.setTenantFeatures('1', ['f1'])).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should translate INVALID_FEATURE_IDS into BadRequestException', async () => {
      tenantsRepo.findTenantById.mockResolvedValue({ id: '1' });
      tenantsRepo.setTenantFeatures.mockRejectedValue(new Error('INVALID_FEATURE_IDS'));
      await expect(service.setTenantFeatures('1', ['f1'])).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should invalidate tenant users and return features on success', async () => {
      tenantsRepo.findTenantById.mockResolvedValue({ id: '1' });
      tenantsRepo.setTenantFeatures.mockResolvedValue(undefined);
      tenantsRepo.listTenantUsers.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);
      tenantsRepo.getTenantFeatures.mockResolvedValue([{ id: 'f1' }]);
      const result = await service.setTenantFeatures('1', ['f1']);
      expect(authorizationService.invalidateForUsers).toHaveBeenCalledWith(['u1', 'u2']);
      expect(result).toEqual([{ id: 'f1' }]);
    });
  });

  describe('createTenantUser', () => {
    it('should hash the password and return the new id', async () => {
      tenantsRepo.createTenantUser.mockResolvedValue({ id: 'u1' });
      const result = await service.createTenantUser('t1', {
        email: 'a@b.com',
        password: 'secret',
        fullName: 'John',
      });
      expect(result).toEqual({ id: 'u1' });
      expect(tenantsRepo.createTenantUser).toHaveBeenCalledWith('t1', {
        email: 'a@b.com',
        passwordHash: 'hashed',
        fullName: 'John',
        phone: undefined,
      });
    });

    it('should map duplicate errors into ConflictException', async () => {
      tenantsRepo.createTenantUser.mockRejectedValue(new Error('duplicate key value'));
      await expect(
        service.createTenantUser('t1', {
          email: 'a@b.com',
          password: 'secret',
          fullName: 'John',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateTenantUser', () => {
    it('should map USER_NOT_FOUND to NotFoundException', async () => {
      tenantsRepo.updateTenantUser.mockRejectedValue(new Error('USER_NOT_FOUND'));
      await expect(
        service.updateTenantUser('t1', 'u1', { fullName: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should invalidate the user cache on success', async () => {
      tenantsRepo.updateTenantUser.mockResolvedValue(undefined);
      await service.updateTenantUser('t1', 'u1', { fullName: 'X' });
      expect(authorizationService.invalidateForUser).toHaveBeenCalledWith('u1');
    });
  });

  describe('setUserGroups', () => {
    it('should map INVALID_GROUP_IDS to BadRequestException', async () => {
      tenantsRepo.setUserGroups.mockRejectedValue(new Error('INVALID_GROUP_IDS'));
      await expect(service.setUserGroups('t1', 'u1', ['g1'])).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should return ok and invalidate on success', async () => {
      tenantsRepo.setUserGroups.mockResolvedValue(undefined);
      const result = await service.setUserGroups('t1', 'u1', ['g1']);
      expect(result).toEqual({ ok: true });
      expect(authorizationService.invalidateForUser).toHaveBeenCalledWith('u1');
    });
  });

  describe('setGroupFeatures', () => {
    it('should map FEATURE_NOT_IN_TENANT to BadRequestException', async () => {
      tenantsRepo.setGroupFeatures.mockRejectedValue(new Error('FEATURE_NOT_IN_TENANT'));
      await expect(service.setGroupFeatures('t1', 'g1', ['f1'])).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should invalidate the group and return ok on success', async () => {
      tenantsRepo.setGroupFeatures.mockResolvedValue(undefined);
      const result = await service.setGroupFeatures('t1', 'g1', ['f1']);
      expect(result).toEqual({ ok: true });
      expect(authorizationService.invalidateForGroup).toHaveBeenCalledWith('g1');
    });
  });

  describe('setTenantAdmin', () => {
    it('should invalidate the new and previous admins', async () => {
      tenantsRepo.setTenantAdmin.mockResolvedValue(['u2', 'u1']);
      await expect(service.setTenantAdmin('t1', 'u2')).resolves.toEqual({ ok: true });
      expect(authorizationService.invalidateForUser).toHaveBeenCalledWith('u2');
      expect(authorizationService.invalidateForUser).toHaveBeenCalledWith('u1');
    });

    it('should map USER_NOT_FOUND to NotFoundException', async () => {
      tenantsRepo.setTenantAdmin.mockRejectedValue(new Error('USER_NOT_FOUND'));
      await expect(service.setTenantAdmin('t1', 'x')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('createTenantUser (admin)', () => {
    it('should reject unknown tenant', async () => {
      tenantsRepo.findTenantById.mockResolvedValue(null);
      await expect(
        service.createTenantUser('nope', { email: 'a@b.c', password: '12345678', fullName: 'A' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
