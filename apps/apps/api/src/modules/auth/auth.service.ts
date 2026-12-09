import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';
import type { StringValue } from 'ms';
import type { Configuration } from '../../config';
import type { JwtUserClaims, UserWithProfile } from '@repo/domain';
import { ApprovalStatus } from '@repo/domain';
import { SignUpUseCase } from './use-cases/sign-up.use-case';
import { LoginUseCase } from './use-cases/login.use-case';
import { RefreshTokenUseCase } from './use-cases/refresh-token.use-case';
import { UpdatePasswordUseCase } from './use-cases/update-password.use-case';
import { RequestMagicLinkUseCase } from './use-cases/request-magic-link.use-case';
import { RequestPasswordResetUseCase } from './use-cases/request-password-reset.use-case';
import { ResetPasswordUseCase } from './use-cases/reset-password.use-case';
import { ProfilesRepository } from '../users/profiles.repository';
import { UserApprovalStatusRepository } from '../users/user-approval-status.repository';
import { AuthorizationRepository } from '../authorization/authorization.repository';
import { AuthorizationService } from '../authorization/authorization.service';
import { RefreshTokensRepository } from './refresh-tokens.repository';
import { MagicLinkTokensRepository } from './magic-link-tokens.repository';
import { PasswordResetTokensRepository } from './password-reset-tokens.repository';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE_MS,
  REFRESH_TOKEN_MAX_AGE_MS,
} from './constants';
import { UsersRepository } from '../users/users.repository';
import { MailService } from '../../mail/mail.service';

const MAGIC_LINK_TTL_SECONDS = 15 * 60; // 15 minutes
const PASSWORD_RESET_TTL_SECONDS = 60 * 60; // 1 hour

export type JwtPayload = JwtUserClaims & { iat?: number; exp?: number };

@Injectable()
export class AuthService {
  private readonly isProduction: boolean;
  private readonly accessTtl: string;
  private readonly refreshTtl: string;

  constructor(
    private readonly config: ConfigService<Configuration>,
    private readonly jwtService: JwtService,
    private readonly usersRepo: UsersRepository,
    private readonly profilesRepo: ProfilesRepository,
    private readonly approvalRepo: UserApprovalStatusRepository,
    private readonly authzRepo: AuthorizationRepository,
    private readonly authorizationService: AuthorizationService,
    private readonly refreshTokensRepo: RefreshTokensRepository,
    private readonly magicLinkTokensRepo: MagicLinkTokensRepository,
    private readonly passwordResetTokensRepo: PasswordResetTokensRepository,
    private readonly mailService: MailService,
  ) {
    this.isProduction =
      this.config.get('app.nodeEnv', { infer: true }) === 'prod';
    this.accessTtl =
      this.config.get('jwt.accessTokenTtl', { infer: true }) ?? '15m';
    this.refreshTtl =
      this.config.get('jwt.refreshTokenTtl', { infer: true }) ?? '60d';
  }

  private getRefreshSecret(): string {
    const secret = this.config.get('jwt.refreshSecret', { infer: true });
    if (!secret) throw new Error('JWT_REFRESH_SECRET not set');
    return secret;
  }

  async signUp(data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string | null;
  }): Promise<void> {
    const signUp = new SignUpUseCase(this.usersRepo);
    await signUp.execute(data);
  }

  async login(
    data: { email: string; password: string },
    res: Response,
  ): Promise<UserWithProfile> {
    const login = new LoginUseCase(
      this.usersRepo,
      this.profilesRepo,
      this.approvalRepo,
      this.authzRepo,
    );
    const user = await login.execute(data);
    await this.usersRepo.markFirstAccess(user.id);
    const accessToken = this.signAccessToken(user);
    const refreshToken = uuidv4();
    const refreshTokenHash = this.hashToken(refreshToken);
    const refreshExpires = this.parseRefreshExpires();
    await this.refreshTokensRepo.saveToken({
      userId: user.id,
      tokenHash: refreshTokenHash,
      expiresAt: refreshExpires,
    });
    this.setCookies(res, accessToken, refreshToken);
    return user;
  }

  async refresh(refreshTokenValue: string, res: Response): Promise<UserWithProfile> {
    const hash = this.hashToken(refreshTokenValue);
    const refresh = new RefreshTokenUseCase(
      this.refreshTokensRepo,
      this.usersRepo,
      this.profilesRepo,
      this.approvalRepo,
      this.authzRepo,
    );
    const { user } = await refresh.execute({ tokenHash: hash });
    const accessToken = this.signAccessToken(user);
    const newRefreshToken = uuidv4();
    const newHash = this.hashToken(newRefreshToken);
    const refreshExpires = this.parseRefreshExpires();
    await this.refreshTokensRepo.saveToken({
      userId: user.id,
      tokenHash: newHash,
      expiresAt: refreshExpires,
    });
    this.setCookies(res, accessToken, newRefreshToken);
    return user;
  }

  async logout(userId: string, res: Response): Promise<void> {
    await this.refreshTokensRepo.revokeAllForUser(userId);
    this.clearCookies(res);
  }

  async getMe(userId: string): Promise<UserWithProfile | null> {
    const user = await this.usersRepo.findById(userId);
    if (!user) return null;
    const statusRow = await this.approvalRepo.getByUserId(user.id);
    if (!statusRow || statusRow.isSoftDeleted) return null;
    const eff = await this.authorizationService.getEffectivePermissions(user.id);
    const profile = await this.profilesRepo.findByUserId(user.id);
    if (!profile) return null;
    return {
      id: user.id,
      email: user.email,
      tenantId: eff.tenantId,
      tenantSlug: eff.tenantSlug,
      approvalStatus: statusRow.status as UserWithProfile['approvalStatus'],
      groups: eff.groups,
      permissions: eff.permissions,
      profile: {
        fullName: profile.fullName,
        phone: profile.phone,
        theme: profile.theme,
        brandImage: profile.brandImage,
        profileImage: profile.profileImage,
        companyWebsite: profile.companyWebsite ?? null,
        companyName: profile.companyName ?? null,
        companySlogan: profile.companySlogan ?? null,
      },
    };
  }

  async updatePassword(
    userId: string,
    data: { currentPassword: string; newPassword: string },
  ): Promise<void> {
    const updatePw = new UpdatePasswordUseCase(this.usersRepo);
    await updatePw.execute({
      userId,
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    });
    await this.refreshTokensRepo.revokeAllForUser(userId);
  }

  async updateProfile(userId: string, data: {
    fullName: string;
    phone?: string | null;
    companyWebsite?: string | null;
    companyName?: string | null;
    companySlogan?: string | null;
  }): Promise<UserWithProfile> {
    const current = await this.getMe(userId);
    if (!current) throw new UnauthorizedException('Invalid session');
    await this.profilesRepo.updateProfile(userId, data);
    const user = await this.getMe(userId);
    if (!user) throw new UnauthorizedException('Invalid session');
    return user;
  }

  /** Generates a magic link for an existing approved user. */
  async generateMagicLinkForUser(
    userId: string,
    email: string,
    redirectPath?: string,
  ): Promise<string> {
    await this.magicLinkTokensRepo.deleteByUserId(userId);
    const tokenRaw = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(tokenRaw).digest('hex');
    await this.magicLinkTokensRepo.save({
      tokenHash,
      userId,
      ttlSeconds: MAGIC_LINK_TTL_SECONDS,
    });
    const frontendUrl = this.config.get('frontend.url', { infer: true }) ?? '';
    let link = `${frontendUrl}/auth/magic-link?token=${encodeURIComponent(tokenRaw)}`;
    if (redirectPath) {
      link += `&redirect=${encodeURIComponent(redirectPath)}`;
    }
    return link;
  }

  async requestMagicLink(email: string): Promise<void> {
    const useCase = new RequestMagicLinkUseCase(this.usersRepo, this.approvalRepo);
    let result: { userId: string; email: string };
    try {
      result = await useCase.execute({ email });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'USER_NOT_FOUND' || msg === 'USER_NOT_APPROVED') {
        return;
      }
      throw err;
    }
    await this.magicLinkTokensRepo.deleteByUserId(result.userId);
    const tokenRaw = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(tokenRaw).digest('hex');
    await this.magicLinkTokensRepo.save({
      tokenHash,
      userId: result.userId,
      ttlSeconds: MAGIC_LINK_TTL_SECONDS,
    });
    const frontendUrl = this.config.get('frontend.url', { infer: true }) ?? '';
    const link = `${frontendUrl}/auth/magic-link?token=${encodeURIComponent(tokenRaw)}`;
    await this.mailService.sendMagicLinkEmail(
      result.email,
      link,
      Math.floor(MAGIC_LINK_TTL_SECONDS / 60),
    );
  }

  async verifyMagicLink(token: string, res: Response): Promise<UserWithProfile> {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const userId = await this.magicLinkTokensRepo.findAndConsume(tokenHash);
    if (!userId) {
      throw new UnauthorizedException('Invalid or expired link');
    }
    await this.usersRepo.markFirstAccess(userId);
    const user = await this.getMe(userId);
    if (!user) throw new UnauthorizedException('User not found');
    if (user.approvalStatus !== ApprovalStatus.Approved) {
      throw new UnauthorizedException('Invalid or expired link');
    }
    const accessToken = this.signAccessToken(user);
    const refreshToken = uuidv4();
    const refreshTokenHash = this.hashToken(refreshToken);
    const refreshExpires = this.parseRefreshExpires();
    await this.refreshTokensRepo.saveToken({
      userId: user.id,
      tokenHash: refreshTokenHash,
      expiresAt: refreshExpires,
    });
    this.setCookies(res, accessToken, refreshToken);
    return user;
  }

  async requestPasswordReset(email: string): Promise<void> {
    const useCase = new RequestPasswordResetUseCase(this.usersRepo);
    let result: { userId: string; email: string };
    try {
      result = await useCase.execute({ email });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'USER_NOT_FOUND') {
        return;
      }
      throw err;
    }
    await this.passwordResetTokensRepo.deleteByUserId(result.userId);
    const tokenRaw = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(tokenRaw).digest('hex');
    await this.passwordResetTokensRepo.save({
      tokenHash,
      userId: result.userId,
      ttlSeconds: PASSWORD_RESET_TTL_SECONDS,
    });
    const frontendUrl = this.config.get('frontend.url', { infer: true }) ?? '';
    const resetUrl = `${frontendUrl}/auth/reset-password?token=${encodeURIComponent(tokenRaw)}`;
    const expiresInHours = Math.floor(PASSWORD_RESET_TTL_SECONDS / 3600);
    await this.mailService.sendForgotPasswordEmail(result.email, resetUrl, expiresInHours);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const userId = await this.passwordResetTokensRepo.findAndConsume(tokenHash);
    if (!userId) {
      throw new BadRequestException('Invalid or expired reset link');
    }
    const resetPw = new ResetPasswordUseCase(this.usersRepo);
    await resetPw.execute({ userId, newPassword });
    await this.refreshTokensRepo.revokeAllForUser(userId);
  }

  private setCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ): void {
    const cookieOpts = {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax' as const,
      path: '/',
    };
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
      ...cookieOpts,
      maxAge: ACCESS_TOKEN_MAX_AGE_MS,
    });
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      ...cookieOpts,
      maxAge: REFRESH_TOKEN_MAX_AGE_MS,
    });
  }

  private clearCookies(res: Response): void {
    const cookieOpts = {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax' as const,
      path: '/',
    };
    res.clearCookie(ACCESS_TOKEN_COOKIE, cookieOpts);
    res.clearCookie(REFRESH_TOKEN_COOKIE, cookieOpts);
  }

  private signAccessToken(user: UserWithProfile): string {
    return this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        approvalStatus: user.approvalStatus,
        tenantId: user.tenantId ?? null,
      },
      { expiresIn: this.accessTtl as StringValue },
    );
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private parseRefreshExpires(): Date {
    const ttl = this.refreshTtl;
    const days = parseInt(ttl.replace('d', ''), 10);
    if (ttl.endsWith('d') && !Number.isNaN(days)) {
      const d = new Date();
      d.setDate(d.getDate() + days);
      return d;
    }
    const d = new Date();
    d.setTime(d.getTime() + REFRESH_TOKEN_MAX_AGE_MS);
    return d;
  }

  mapAuthError(err: unknown): never {
    const message = err instanceof Error ? err.message : 'AUTH_ERROR';
    if (message === 'Invalid or expired link') {
      throw new UnauthorizedException(message);
    }
    if (message === 'Invalid or expired reset link') {
      throw new BadRequestException(message);
    }
    if (message === 'EMAIL_ALIAS_NOT_ALLOWED') {
      throw new BadRequestException('Email alias (+) is not allowed');
    }
    if (
      message === 'EMAIL_ALREADY_EXISTS' ||
      message === 'INVALID_CREDENTIALS' ||
      message === 'USER_REJECTED' ||
      message === 'USER_ACCOUNT_DISABLED' ||
      message === 'INVALID_REFRESH_TOKEN' ||
      message === 'USER_NOT_FOUND' ||
      message === 'PROFILE_NOT_FOUND' ||
      message === 'INVALID_CURRENT_PASSWORD'
    ) {
      throw new UnauthorizedException('Invalid credentials or session');
    }
    throw new UnauthorizedException('Unauthorized');
  }
}
