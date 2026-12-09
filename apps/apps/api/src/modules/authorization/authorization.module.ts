import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedisModule } from '../../redis/redis.module';
import { PermissionGroupEntity } from './entities/permission-group.entity';
import { UserPermissionGroupEntity } from './entities/user-permission-group.entity';
import { UserPermissionEntity } from './entities/user-permission.entity';
import { AuthorizationRepository } from './authorization.repository';
import { AuthorizationService } from './authorization.service';
import { LoadUserAuthorizationGuard } from './load-user-authorization.guard';
import { PermissionGuard } from './permission.guard';

@Module({
  imports: [
    RedisModule,
    TypeOrmModule.forFeature([
      PermissionGroupEntity,
      UserPermissionGroupEntity,
      UserPermissionEntity,
    ]),
  ],
  providers: [
    AuthorizationRepository,
    AuthorizationService,
    LoadUserAuthorizationGuard,
    PermissionGuard,
  ],
  exports: [
    AuthorizationRepository,
    AuthorizationService,
    LoadUserAuthorizationGuard,
    PermissionGuard,
  ],
})
export class AuthorizationModule {}
