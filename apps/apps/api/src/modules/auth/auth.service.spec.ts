import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ApprovalStatus } from '@repo/domain';
import { AuthService } from './auth.service';

vi.mock('bcrypt', () => ({
  hash: vi.fn().mockResolvedValue('hashed'),
  compare: vi.fn().mockResolvedValue(true),
}));

describe('AuthService', () => {
  const config = { get: vi.fn() };
  const jwtService = { sign: vi.fn().mockReturnValue('access-token') };
  const usersRepo = {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    markFirstAccess: vi.fn(),
  };
  const profilesRepo = { findByUserId: vi.fn() };
  const approvalRepo = { getByUserId: vi.fn() };
  const authzRepo = { computeEffectivePermissionsFromDb: vi.fn() };
  const authorizationService = { getEffectivePermissions: vi.fn() };
  const refreshTokensRepo = {
    saveToken: vi.fn(),
    revokeAllForUser: vi.fn(),
    findValidToken: vi.fn(),
    revokeToken: vi.fn(),
  };
  const magicLinkTokensRepo = {
    deleteByUserId: vi.fn(),
    save: vi.fn(),
    findAndConsume: vi.fn(),
  };
  const passwordResetTokensRepo = {
    deleteByUserId: vi.fn(),
    save: vi.fn(),
    findAndConsume: vi.fn(),
  };
  const mailService = {
    sendMagicLinkEmail: vi.fn(),
    sendForgotPasswordEmail: vi.fn(),
  };

  let service: AuthService;
  const res = { cookie: vi.fn(), clearCookie: vi.fn() } as any;

  const profile = {
    fullName: 'John Doe',
    phone: null,
    theme: 'light',
    brandImage: null,
    profileImage: null,
    companyWebsite: null,
    companyName: null,
    companySlogan: null,
  };
  const eff = {
    tenantId: 't1',
    tenantSlug: 'tenant',
    groups: ['g1'],
    permissions: ['p1'],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    config.get.mockReturnValue('15m');
    service = new AuthService(
      config as any,
      jwtService as any,
      usersRepo as any,
      profilesRepo as any,
      approvalRepo as any,
      authzRepo as any,
      authorizationService as any,
      refreshTokensRepo as any,
      magicLinkTokensRepo as any,
      passwordResetTokensRepo as any,
      mailService as any,
    );
  });

  describe('login', () => {
    it('should authenticate, persist a refresh token and set cookies', async () => {
      usersRepo.findByEmail.mockResolvedValue({
        id: 'u1',
        email: 'john@example.com',
        passwordHash: 'hashed',
      });
      approvalRepo.getByUserId.mockResolvedValue({
        status: ApprovalStatus.Approved,
        isSoftDeleted: false,
      });
      authzRepo.computeEffectivePermissionsFromDb.mockResolvedValue(eff);
      profilesRepo.findByUserId.mockResolvedValue(profile);

      const user = await service.login(
        { email: 'john@example.com', password: 'secret' },
        res,
      );

      expect(user.id).toBe('u1');
      expect(usersRepo.markFirstAccess).toHaveBeenCalledWith('u1');
      expect(refreshTokensRepo.saveToken).toHaveBeenCalledTimes(1);
      expect(res.cookie).toHaveBeenCalledTimes(2);
    });
  });

  describe('logout', () => {
    it('should revoke all tokens and clear cookies', async () => {
      await service.logout('u1', res);
      expect(refreshTokensRepo.revokeAllForUser).toHaveBeenCalledWith('u1');
      expect(res.clearCookie).toHaveBeenCalledTimes(2);
    });
  });

  describe('getMe', () => {
    it('should return null when the user does not exist', async () => {
      usersRepo.findById.mockResolvedValue(null);
      expect(await service.getMe('u1')).toBeNull();
    });

    it('should return null when the approval row is missing or soft-deleted', async () => {
      usersRepo.findById.mockResolvedValue({ id: 'u1', email: 'a@b.com' });
      approvalRepo.getByUserId.mockResolvedValue({
        status: ApprovalStatus.Approved,
        isSoftDeleted: true,
      });
      expect(await service.getMe('u1')).toBeNull();
    });

    it('should build the profile when everything resolves', async () => {
      usersRepo.findById.mockResolvedValue({ id: 'u1', email: 'a@b.com' });
      approvalRepo.getByUserId.mockResolvedValue({
        status: ApprovalStatus.Approved,
        isSoftDeleted: false,
      });
      authorizationService.getEffectivePermissions.mockResolvedValue(eff);
      profilesRepo.findByUserId.mockResolvedValue(profile);

      const me = await service.getMe('u1');
      expect(me?.email).toBe('a@b.com');
      expect(me?.permissions).toEqual(['p1']);
    });
  });

  describe('resetPassword', () => {
    it('should throw BadRequestException when the token is invalid', async () => {
      passwordResetTokensRepo.findAndConsume.mockResolvedValue(null);
      await expect(service.resetPassword('tok', 'newpass')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('verifyMagicLink', () => {
    it('should throw UnauthorizedException when the token is invalid', async () => {
      magicLinkTokensRepo.findAndConsume.mockResolvedValue(null);
      await expect(service.verifyMagicLink('tok', res)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('requestMagicLink', () => {
    it('should swallow USER_NOT_FOUND without sending an email', async () => {
      usersRepo.findByEmail.mockResolvedValue(null);
      await service.requestMagicLink('missing@example.com');
      expect(mailService.sendMagicLinkEmail).not.toHaveBeenCalled();
    });
  });

  describe('mapAuthError', () => {
    it('should map "Invalid or expired link" to UnauthorizedException', () => {
      expect(() => service.mapAuthError(new Error('Invalid or expired link'))).toThrow(
        UnauthorizedException,
      );
    });

    it('should map reset link errors to BadRequestException', () => {
      expect(() =>
        service.mapAuthError(new Error('Invalid or expired reset link')),
      ).toThrow(BadRequestException);
    });

    it('should map EMAIL_ALIAS_NOT_ALLOWED to BadRequestException', () => {
      expect(() => service.mapAuthError(new Error('EMAIL_ALIAS_NOT_ALLOWED'))).toThrow(
        BadRequestException,
      );
    });

    it('should map credential errors to UnauthorizedException', () => {
      expect(() => service.mapAuthError(new Error('INVALID_CREDENTIALS'))).toThrow(
        UnauthorizedException,
      );
    });

    it('should default unknown errors to UnauthorizedException', () => {
      expect(() => service.mapAuthError(new Error('SOMETHING_ELSE'))).toThrow(
        UnauthorizedException,
      );
    });
  });
});
