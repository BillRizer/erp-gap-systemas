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
  Req,
  UseGuards,
} from '@nestjs/common';
import { RequirePermission } from '../authorization/permission.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ListQueryDto, listQuerySchema } from '../../common/dto/list-query.dto';
import { TenantScoped } from './decorators/tenant-scoped.decorator';
import { TenantScopeGuard, type TenantScopedRequest } from './guards/tenant-scope.guard';
import { TenantsService } from './tenants.service';
import {
  CreateTenantUserDto,
  createTenantUserSchema,
} from './dto/create-tenant-user.dto';
import {
  UpdateTenantUserDto,
  updateTenantUserSchema,
} from './dto/update-tenant-user.dto';
import {
  CreateTenantGroupDto,
  createTenantGroupSchema,
} from './dto/create-tenant-group.dto';
import {
  UpdateTenantGroupDto,
  updateTenantGroupSchema,
} from './dto/update-tenant-group.dto';
import { SetUserGroupsDto, setUserGroupsSchema } from './dto/set-user-groups.dto';
import {
  SetGroupFeaturesDto,
  setGroupFeaturesSchema,
} from './dto/set-group-features.dto';

@Controller('tenant')
@UseGuards(TenantScopeGuard)
@TenantScoped()
export class TenantManagerController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get('users')
  @RequirePermission('tenant.users.read')
  listUsers(
    @Req() req: TenantScopedRequest,
    @Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto,
  ) {
    return this.tenantsService.listTenantUsers(req.tenantScopeId!, query);
  }

  @Post('users')
  @RequirePermission('tenant.users.write')
  createUser(
    @Req() req: TenantScopedRequest,
    @Body(new ZodValidationPipe(createTenantUserSchema)) dto: CreateTenantUserDto,
  ) {
    return this.tenantsService.createTenantUser(req.tenantScopeId!, dto);
  }

  @Patch('users/:id')
  @RequirePermission('tenant.users.write')
  updateUser(
    @Req() req: TenantScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTenantUserSchema)) dto: UpdateTenantUserDto,
  ) {
    return this.tenantsService.updateTenantUser(req.tenantScopeId!, id, dto);
  }

  @Put('users/:id/groups')
  @RequirePermission('tenant.users.write')
  setUserGroups(
    @Req() req: TenantScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setUserGroupsSchema)) dto: SetUserGroupsDto,
  ) {
    return this.tenantsService.setUserGroups(req.tenantScopeId!, id, dto.groupIds);
  }

  @Get('groups')
  @RequirePermission('tenant.groups.read')
  listGroups(
    @Req() req: TenantScopedRequest,
    @Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto,
  ) {
    return this.tenantsService.listTenantGroups(req.tenantScopeId!, query);
  }

  @Post('groups')
  @RequirePermission('tenant.groups.write')
  createGroup(
    @Req() req: TenantScopedRequest,
    @Body(new ZodValidationPipe(createTenantGroupSchema)) dto: CreateTenantGroupDto,
  ) {
    return this.tenantsService.createTenantGroup(req.tenantScopeId!, dto);
  }

  @Patch('groups/:id')
  @RequirePermission('tenant.groups.write')
  updateGroup(
    @Req() req: TenantScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTenantGroupSchema)) dto: UpdateTenantGroupDto,
  ) {
    return this.tenantsService.updateTenantGroup(req.tenantScopeId!, id, dto);
  }

  @Put('groups/:id/features')
  @RequirePermission('tenant.groups.write')
  setGroupFeatures(
    @Req() req: TenantScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setGroupFeaturesSchema)) dto: SetGroupFeaturesDto,
  ) {
    return this.tenantsService.setGroupFeatures(req.tenantScopeId!, id, dto.featureIds);
  }

  @Get('features')
  @RequirePermission('tenant.groups.read')
  listFeatures(
    @Req() req: TenantScopedRequest,
    @Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto,
  ) {
    return this.tenantsService.getAvailableTenantFeatures(req.tenantScopeId!, query);
  }
}
