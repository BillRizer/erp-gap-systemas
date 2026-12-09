import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthorizationModule } from '../authorization/authorization.module';
import { TenantEntity } from './entities/tenant.entity';
import { FeatureEntity } from './entities/feature.entity';
import { FeaturePermissionEntity } from './entities/feature-permission.entity';
import { TenantFeatureEntity } from './entities/tenant-feature.entity';
import { PermissionGroupFeatureEntity } from '../authorization/entities/permission-group-feature.entity';
import { PermissionGroupEntity } from '../authorization/entities/permission-group.entity';
import { UserEntity } from '../users/entities/user.entity';
import { TenantsRepository } from './tenants.repository';
import { TenantsService } from './tenants.service';
import { AdminTenantsController, AdminFeaturesController } from './admin-tenants.controller';
import { TenantManagerController } from './tenant-manager.controller';
import { TenantScopeGuard } from './guards/tenant-scope.guard';

@Module({
  imports: [
    AuthorizationModule,
    TypeOrmModule.forFeature([
      TenantEntity,
      FeatureEntity,
      FeaturePermissionEntity,
      TenantFeatureEntity,
      PermissionGroupFeatureEntity,
      PermissionGroupEntity,
      UserEntity,
    ]),
  ],
  controllers: [AdminTenantsController, AdminFeaturesController, TenantManagerController],
  providers: [TenantsRepository, TenantsService, TenantScopeGuard],
  exports: [TenantsRepository, TenantsService],
})
export class TenantsModule {}
