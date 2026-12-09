import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { LoadUserAuthorizationGuard } from './modules/authorization/load-user-authorization.guard';
import { PermissionGuard } from './modules/authorization/permission.guard';
import { AuthorizationModule } from './modules/authorization/authorization.module';
import { ConfigModule } from './config';
import type { Configuration } from './config';
import { AuthModule } from './modules/auth/auth.module';
import { ExampleModule } from './modules/example/example.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { AdminModule } from './modules/admin/admin.module';
import { ErpModule } from './modules/erp/erp.module';
import { UserEntity } from './modules/users/entities/user.entity';
import { ProfileEntity } from './modules/users/entities/profile.entity';
import { PermissionGroupEntity } from './modules/authorization/entities/permission-group.entity';
import { UserPermissionGroupEntity } from './modules/authorization/entities/user-permission-group.entity';
import { UserPermissionEntity } from './modules/authorization/entities/user-permission.entity';
import { UserApprovalStatusEntity } from './modules/users/entities/user-approval-status.entity';
import { RefreshTokenEntity } from './modules/auth/entities/refresh-token.entity';
import { ExampleItemEntity } from './modules/example/entities/example-item.entity';
import { TenantEntity } from './modules/tenants/entities/tenant.entity';
import { FeatureEntity } from './modules/tenants/entities/feature.entity';
import { FeaturePermissionEntity } from './modules/tenants/entities/feature-permission.entity';
import { TenantFeatureEntity } from './modules/tenants/entities/tenant-feature.entity';
import { PermissionGroupFeatureEntity } from './modules/authorization/entities/permission-group-feature.entity';
import { AppService } from './app.service';
import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule,
    // Limite geral generoso (a UI do ERP faz várias chamadas por tela); rotas de auth têm @Throttle próprio, mais restrito.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1200 }]),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Configuration>) => ({
        connection: {
          host: config.get('redis.host', { infer: true }),
          port: config.get('redis.port', { infer: true }),
          password: config.get('redis.password', { infer: true }) || undefined,
        },
      }),
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Configuration>) => ({
        type: 'postgres',
        host: config.get('postgres.host', { infer: true }),
        port: config.get('postgres.port', { infer: true }),
        username: config.get('postgres.username', { infer: true }),
        password: config.get('postgres.password', { infer: true }),
        database: config.get('postgres.database', { infer: true }),
        entities: [
          UserEntity,
          ProfileEntity,
          PermissionGroupEntity,
          UserPermissionGroupEntity,
          UserPermissionEntity,
          UserApprovalStatusEntity,
          RefreshTokenEntity,
          ExampleItemEntity,
          TenantEntity,
          FeatureEntity,
          FeaturePermissionEntity,
          TenantFeatureEntity,
          PermissionGroupFeatureEntity,
        ],
        synchronize: false,
      }),
    }),
    AuthorizationModule,
    AuthModule,
    ExampleModule,
    TenantsModule,
    AdminModule,
    ErpModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: LoadUserAuthorizationGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
})
export class AppModule {}
