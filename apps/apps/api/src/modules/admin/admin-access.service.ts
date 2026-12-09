import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthorizationRepository } from '../authorization/authorization.repository';
import { AuthorizationService } from '../authorization/authorization.service';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { paginateArray } from '../../common/helpers/paginate';

@Injectable()
export class AdminAccessService {
  constructor(
    private readonly authorizationRepo: AuthorizationRepository,
    private readonly authorizationService: AuthorizationService,
  ) {}

  async listPermissionsCatalog(query: ListQueryDto) {
    const permissions = await this.authorizationRepo.listPermissionsCatalog();
    return paginateArray(permissions, query, ['key', 'description']);
  }

  async listGlobalGroups(query: ListQueryDto) {
    const groups = await this.authorizationRepo.listGroups(null);
    return paginateArray(groups, query, ['slug', 'name']);
  }

  async createGlobalGroup(input: {
    slug: string;
    name: string;
    description: string | null;
    permissionKeys: string[];
  }) {
    try {
      return await this.authorizationRepo.createGroup({
        ...input,
        tenantId: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('duplicate') || msg.includes('unique')) {
        throw new ConflictException('Group slug already exists');
      }
      if (msg.startsWith('UNKNOWN_PERMISSION_KEYS')) {
        throw new ConflictException(msg);
      }
      throw err;
    }
  }

  async updateGlobalGroup(
    groupId: string,
    input: {
      name?: string;
      description?: string | null;
      permissionKeys?: string[];
    },
  ) {
    const groups = await this.authorizationRepo.listGroups(null);
    if (!groups.some((g) => g.id === groupId)) {
      throw new NotFoundException('Group not found');
    }
    try {
      await this.authorizationRepo.updateGroup(groupId, input);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('UNKNOWN_PERMISSION_KEYS')) {
        throw new ConflictException(err.message);
      }
      throw err;
    }
    await this.authorizationService.invalidateForGroup(groupId);
    const updated = await this.authorizationRepo.listGroups(null);
    return updated.find((g) => g.id === groupId)!;
  }
}
