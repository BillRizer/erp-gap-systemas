import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { RequirePermission } from '../authorization/permission.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ListQueryDto, listQuerySchema } from '../../common/dto/list-query.dto';
import { TenantsService } from './tenants.service';
import { CreateTenantDto, createTenantSchema } from './dto/create-tenant.dto';
import {
  AdminCreateTenantUserDto,
  adminCreateTenantUserSchema,
  SetTenantAdminDto,
  setTenantAdminSchema,
} from './dto/admin-create-tenant-user.dto';
import { UpdateTenantDto, updateTenantSchema } from './dto/update-tenant.dto';
import {
  SetTenantFeaturesDto,
  setTenantFeaturesSchema,
} from './dto/set-tenant-features.dto';

@Controller('admin/tenants')
export class AdminTenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get()
  @RequirePermission('admin.tenants.read')
  list(@Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto) {
    return this.tenantsService.listTenants(query);
  }

  @Post()
  @RequirePermission('admin.tenants.write')
  create(@Body(new ZodValidationPipe(createTenantSchema)) dto: CreateTenantDto) {
    return this.tenantsService.createTenant(dto);
  }

  @Patch(':id')
  @RequirePermission('admin.tenants.write')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTenantSchema)) dto: UpdateTenantDto,
  ) {
    return this.tenantsService.updateTenant(id, dto);
  }

  @Get(':id/users')
  @RequirePermission('admin.tenants.read')
  listUsers(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto,
  ) {
    return this.tenantsService.listTenantUsers(id, query);
  }

  @Post(':id/users')
  @RequirePermission('admin.tenants.write')
  createUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(adminCreateTenantUserSchema)) dto: AdminCreateTenantUserDto,
  ) {
    return this.tenantsService.createTenantUser(id, dto);
  }

  @Put(':id/admin')
  @RequirePermission('admin.tenants.write')
  setAdmin(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setTenantAdminSchema)) dto: SetTenantAdminDto,
  ) {
    return this.tenantsService.setTenantAdmin(id, dto.userId);
  }

  @Get(':id/features')
  @RequirePermission('admin.features.read')
  getFeatures(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto,
  ) {
    return this.tenantsService.getTenantFeatures(id, query);
  }

  @Put(':id/features')
  @RequirePermission('admin.features.write')
  setFeatures(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setTenantFeaturesSchema)) dto: SetTenantFeaturesDto,
  ) {
    return this.tenantsService.setTenantFeatures(id, dto.featureIds);
  }
}

@Controller('admin/features')
export class AdminFeaturesController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get()
  @RequirePermission('admin.features.read')
  list(@Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto) {
    return this.tenantsService.listFeatures(query);
  }
}
