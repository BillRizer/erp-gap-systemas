import type { StringValue } from 'ms';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Configuration } from '../../config';
import { UserEntity } from '../users/entities/user.entity';
import { ProfileEntity } from '../users/entities/profile.entity';
import { UserApprovalStatusEntity } from '../users/entities/user-approval-status.entity';
import { RefreshTokenEntity } from './entities/refresh-token.entity';
import { UsersRepository } from '../users/users.repository';
import { ProfilesRepository } from '../users/profiles.repository';
import { UserApprovalStatusRepository } from '../users/user-approval-status.repository';
import { RefreshTokensRepository } from './refresh-tokens.repository';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { RedisModule } from '../../redis/redis.module';
import { MagicLinkTokensRepository } from './magic-link-tokens.repository';
import { PasswordResetTokensRepository } from './password-reset-tokens.repository';
import { AuthorizationModule } from '../authorization/authorization.module';
import { MailModule } from '../../mail/mail.module';

@Module({
  imports: [
    MailModule,
    AuthorizationModule,
    RedisModule,
    TypeOrmModule.forFeature([
      UserEntity,
      ProfileEntity,
      UserApprovalStatusEntity,
      RefreshTokenEntity,
    ]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Configuration>) => {
        const secret = config.get('jwt.secret', { infer: true });
        const accessTtl = config.get('jwt.accessTokenTtl', { infer: true }) ?? '15m';
        return {
          secret,
          signOptions: { expiresIn: accessTtl as StringValue },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    UsersRepository,
    ProfilesRepository,
    UserApprovalStatusRepository,
    RefreshTokensRepository,
    MagicLinkTokensRepository,
    PasswordResetTokensRepository,
  ],
  exports: [AuthService, UsersRepository, ProfilesRepository],
})
export class AuthModule {}
