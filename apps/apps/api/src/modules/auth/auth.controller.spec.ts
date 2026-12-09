import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  const authService = {
    signUp: vi.fn(),
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    getMe: vi.fn(),
    requestMagicLink: vi.fn(),
    requestPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
    verifyMagicLink: vi.fn(),
    updatePassword: vi.fn(),
    mapAuthError: vi.fn(() => {
      throw new Error('mapped');
    }),
  };

  let controller: AuthController;
  const res = {} as any;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new AuthController(authService as any);
  });

  it('should delegate signUp to the service', async () => {
    const dto = { email: 'a@b.com', password: 'p', fullName: 'A', phone: null } as any;
    const result = await controller.signUp(dto);
    expect(authService.signUp).toHaveBeenCalledWith({
      email: 'a@b.com',
      password: 'p',
      fullName: 'A',
      phone: null,
    });
    expect(result).toEqual({ message: 'User created. Pending approval.' });
  });

  it('should delegate login and return the user', async () => {
    authService.login.mockResolvedValue({ id: 'u1' });
    const dto = { email: 'a@b.com', password: 'p' } as any;
    const result = await controller.login(dto, res);
    expect(authService.login).toHaveBeenCalledWith(
      { email: 'a@b.com', password: 'p' },
      res,
    );
    expect(result).toEqual({ user: { id: 'u1' } });
  });

  it('should map an error when refresh cookie is missing', async () => {
    const req = { cookies: {} } as any;
    await expect(controller.refresh(req, res)).rejects.toThrow();
    expect(authService.mapAuthError).toHaveBeenCalled();
  });

  it('should delegate logout using the authenticated user id', async () => {
    const req = { user: { sub: 'u1' } } as any;
    const result = await controller.logout(req, res);
    expect(authService.logout).toHaveBeenCalledWith('u1', res);
    expect(result).toEqual({ message: 'Logged out' });
  });

  it('should delegate me and return the user', async () => {
    authService.getMe.mockResolvedValue({ id: 'u1' });
    const req = { user: { sub: 'u1' } } as any;
    const result = await controller.me(req);
    expect(authService.getMe).toHaveBeenCalledWith('u1');
    expect(result).toEqual({ user: { id: 'u1' } });
  });

  it('should always return a generic message for magic link requests', async () => {
    const result = await controller.requestMagicLink({ email: 'a@b.com' } as any);
    expect(authService.requestMagicLink).toHaveBeenCalledWith('a@b.com');
    expect(result.message).toContain('link');
  });

  it('should delegate updatePassword with the authenticated user id', async () => {
    const req = { user: { sub: 'u1' } } as any;
    const dto = { currentPassword: 'old', newPassword: 'new' } as any;
    const result = await controller.updatePassword(req, dto);
    expect(authService.updatePassword).toHaveBeenCalledWith('u1', {
      currentPassword: 'old',
      newPassword: 'new',
    });
    expect(result).toEqual({ message: 'Password updated' });
  });
});
