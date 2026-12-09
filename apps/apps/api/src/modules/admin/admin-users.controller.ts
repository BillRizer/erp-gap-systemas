import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '@repo/domain';
import { ApprovalStatus } from '@repo/domain';
import { RequirePermission } from '../authorization/permission.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ListQueryDto, listQuerySchema } from '../../common/dto/list-query.dto';
import {
  UpdateApprovalStatusDto,
  updateApprovalStatusSchema,
} from '../users/dto/update-approval-status.dto';
import { AdminUsersService } from './admin-users.service';
import {
  CreateAdminUserDto,
  createAdminUserSchema,
} from './dto/create-admin-user.dto';
import {
  UpdateAdminUserDto,
  updateAdminUserSchema,
} from './dto/update-admin-user.dto';
import {
  ResetAdminUserPasswordDto,
  resetAdminUserPasswordSchema,
} from './dto/reset-admin-user-password.dto';
import { SetUserAccessDto, setUserAccessSchema } from './dto/set-user-access.dto';

type AuthRequest = Request & { user: AuthenticatedUser };

@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Get()
  @RequirePermission('admin.users.read')
  list(@Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto) {
    return this.adminUsersService.listUsers(query);
  }

  @Get(':id')
  @RequirePermission('admin.users.read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminUsersService.getUser(id);
  }

  @Post()
  @RequirePermission('admin.users.write')
  create(@Body(new ZodValidationPipe(createAdminUserSchema)) dto: CreateAdminUserDto) {
    return this.adminUsersService.createUser({
      email: dto.email,
      password: dto.password,
      fullName: dto.fullName,
      phone: dto.phone,
      tenantId: dto.tenantId,
      approvalStatus: dto.approvalStatus as ApprovalStatus | undefined,
    });
  }

  @Patch(':id')
  @RequirePermission('admin.users.write')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateAdminUserSchema)) dto: UpdateAdminUserDto,
  ) {
    return this.adminUsersService.updateUser(id, dto);
  }

  @Patch(':id/approval')
  @RequirePermission('admin.users.write')
  updateApproval(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateApprovalStatusSchema)) dto: UpdateApprovalStatusDto,
  ) {
    return this.adminUsersService.updateApprovalStatus(
      id,
      dto.status as ApprovalStatus,
      req.user.sub,
      dto.reason,
    );
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('admin.users.write')
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(resetAdminUserPasswordSchema)) dto: ResetAdminUserPasswordDto,
  ) {
    await this.adminUsersService.resetPassword(id, dto.password);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('admin.users.write')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.adminUsersService.softDeleteUser(id);
  }

  @Put(':id/access')
  @RequirePermission('admin.access.manage')
  setAccess(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setUserAccessSchema)) dto: SetUserAccessDto,
  ) {
    return this.adminUsersService.setUserAccess(
      id,
      dto.groupIds,
      dto.extraPermissionKeys,
    );
  }
}
