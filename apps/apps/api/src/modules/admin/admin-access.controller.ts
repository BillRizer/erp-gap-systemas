import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermission } from '../authorization/permission.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ListQueryDto, listQuerySchema } from '../../common/dto/list-query.dto';
import { AdminAccessService } from './admin-access.service';
import {
  CreateAccessGroupDto,
  createAccessGroupSchema,
} from './dto/create-access-group.dto';
import {
  UpdateAccessGroupDto,
  updateAccessGroupSchema,
} from './dto/update-access-group.dto';

@Controller('admin/access')
export class AdminAccessController {
  constructor(private readonly adminAccessService: AdminAccessService) {}

  @Get('permissions')
  @RequirePermission('admin.access.manage')
  listPermissions(@Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto) {
    return this.adminAccessService.listPermissionsCatalog(query);
  }

  @Get('groups')
  @RequirePermission('admin.access.manage')
  listGroups(@Query(new ZodValidationPipe(listQuerySchema)) query: ListQueryDto) {
    return this.adminAccessService.listGlobalGroups(query);
  }

  @Post('groups')
  @RequirePermission('admin.access.manage')
  createGroup(@Body(new ZodValidationPipe(createAccessGroupSchema)) dto: CreateAccessGroupDto) {
    return this.adminAccessService.createGlobalGroup({
      slug: dto.slug,
      name: dto.name,
      description: dto.description ?? null,
      permissionKeys: dto.permissionKeys,
    });
  }

  @Patch('groups/:id')
  @RequirePermission('admin.access.manage')
  updateGroup(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateAccessGroupSchema)) dto: UpdateAccessGroupDto,
  ) {
    return this.adminAccessService.updateGlobalGroup(id, dto);
  }
}
