import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Res,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Response, Request } from 'express';
import { AuthService } from './auth.service';
import type { AuthenticatedUser } from '@repo/domain';
import { Public } from '../../common/decorators/public.decorator';
import { AllowAuthenticated } from '../../common/decorators/allow-authenticated.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SignUpDto, signUpSchema } from './dto/sign-up.dto';
import { LoginDto, loginSchema } from './dto/login.dto';
import { UpdatePasswordDto, updatePasswordSchema } from './dto/update-password.dto';
import {
  MagicLinkRequestDto,
  magicLinkRequestSchema,
} from './dto/magic-link-request.dto';
import {
  MagicLinkVerifyDto,
  magicLinkVerifySchema,
} from './dto/magic-link-verify.dto';
import {
  ForgotPasswordRequestDto,
  forgotPasswordRequestSchema,
} from './dto/forgot-password-request.dto';
import { ResetPasswordDto, resetPasswordSchema } from './dto/reset-password.dto';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from './constants';
import { UpdateProfileDto, updateProfileSchema } from '../users/dto/update-profile.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  async signUp(@Body(new ZodValidationPipe(signUpSchema)) dto: SignUpDto): Promise<{ message: string }> {
    try {
      await this.authService.signUp({
        email: dto.email,
        password: dto.password,
        fullName: dto.fullName,
        phone: dto.phone,
      });
      return { message: 'User created. Pending approval.' };
    } catch (err) {
      this.authService.mapAuthError(err);
    }
  }

  @Post('login')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 300_000 } })
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: unknown }> {
    try {
      const user = await this.authService.login(
        { email: dto.email, password: dto.password },
        res,
      );
      return { user };
    } catch (err) {
      this.authService.mapAuthError(err);
    }
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: unknown }> {
    const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
    if (!refreshToken) {
      throw this.authService.mapAuthError(new Error('INVALID_REFRESH_TOKEN'));
    }
    try {
      const user = await this.authService.refresh(refreshToken, res);
      return { user };
    } catch (err) {
      this.authService.mapAuthError(err);
    }
  }

  @Post('logout')
  @AllowAuthenticated()
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request & { user: AuthenticatedUser },
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    await this.authService.logout(req.user.sub, res);
    return { message: 'Logged out' };
  }

  @Get('me')
  @AllowAuthenticated()
  async me(@Req() req: Request & { user: AuthenticatedUser }): Promise<{ user: unknown }> {
    const user = await this.authService.getMe(req.user.sub);
    if (!user) {
      throw this.authService.mapAuthError(new Error('USER_NOT_FOUND'));
    }
    return { user };
  }

  @Post('magic-link/request')
  @Public()
  @Throttle({ default: { limit: 3, ttl: 300_000 } })
  @HttpCode(HttpStatus.OK)
  async requestMagicLink(@Body(new ZodValidationPipe(magicLinkRequestSchema)) dto: MagicLinkRequestDto): Promise<{ message: string }> {
    try {
      await this.authService.requestMagicLink(dto.email);
    } catch {
      // do not reveal whether the user exists or has been approved
    }
    return {
      message: 'Se o e-mail estiver cadastrado, enviaremos um link de acesso.',
    };
  }

  @Post('forgot-password')
  @Public()
  @Throttle({ default: { limit: 3, ttl: 300_000 } })
  @HttpCode(HttpStatus.OK)
  async requestForgotPassword(@Body(new ZodValidationPipe(forgotPasswordRequestSchema)) dto: ForgotPasswordRequestDto): Promise<{ message: string }> {
    try {
      await this.authService.requestPasswordReset(dto.email);
    } catch {
      // generic response (does not reveal whether the user exists)
    }
    return {
      message: 'Se o e-mail estiver cadastrado, enviaremos um link para redefinir sua senha.',
    };
  }

  @Post('reset-password')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 300_000 } })
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordDto): Promise<{ message: string }> {
    try {
      await this.authService.resetPassword(dto.token, dto.newPassword);
      return { message: 'Password reset successfully' };
    } catch (err) {
      this.authService.mapAuthError(err);
    }
  }

  @Post('magic-link/verify')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 300_000 } })
  @HttpCode(HttpStatus.OK)
  async verifyMagicLink(
    @Body(new ZodValidationPipe(magicLinkVerifySchema)) dto: MagicLinkVerifyDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: unknown }> {
    try {
      const user = await this.authService.verifyMagicLink(dto.token, res);
      return { user };
    } catch (err) {
      this.authService.mapAuthError(err);
    }
  }

  @Patch('password')
  @AllowAuthenticated()
  @HttpCode(HttpStatus.OK)
  async updatePassword(
    @Req() req: Request & { user: AuthenticatedUser },
    @Body(new ZodValidationPipe(updatePasswordSchema)) dto: UpdatePasswordDto,
  ): Promise<{ message: string }> {
    try {
      await this.authService.updatePassword(req.user.sub, {
        currentPassword: dto.currentPassword,
        newPassword: dto.newPassword,
      });
      return { message: 'Password updated' };
    } catch (err) {
      this.authService.mapAuthError(err);
    }
  }

  @Patch('profile')
  @AllowAuthenticated()
  async updateProfile(
    @Req() req: Request & { user: AuthenticatedUser },
    @Body(new ZodValidationPipe(updateProfileSchema)) dto: UpdateProfileDto,
  ): Promise<{ user: unknown }> {
    return { user: await this.authService.updateProfile(req.user.sub, dto) };
  }
}
