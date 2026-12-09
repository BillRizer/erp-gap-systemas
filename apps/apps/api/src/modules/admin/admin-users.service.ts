import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { ApprovalStatus } from '@repo/domain';
import { AdminUsersRepository } from './admin-users.repository';
import { UserApprovalStatusRepository } from '../users/user-approval-status.repository';
import { AuthorizationService } from '../authorization/authorization.service';
import { AuthorizationRepository } from '../authorization/authorization.repository';
import { TenantsRepository } from '../tenants/tenants.repository';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { paginateArray } from '../../common/helpers/paginate';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly adminUsersRepo: AdminUsersRepository,
    private readonly approvalRepo: UserApprovalStatusRepository,
    private readonly authorizationService: AuthorizationService,
    private readonly authorizationRepo: AuthorizationRepository,
    private readonly tenantsRepo: TenantsRepository,
  ) {}

  async listUsers(query: ListQueryDto) {
    const users = await this.adminUsersRepo.listUsers();
    return paginateArray(users, query, ['email', 'fullName']);
  }

  async getUser(id: string) {
    const user = await this.adminUsersRepo.getUserById(id);
    if (!user) throw new NotFoundException('User not found');
    const access = await this.authorizationRepo.getUserAccess(id);
    return { ...user, access };
  }

  async createUser(input: {
    email: string;
    password: string;
    fullName: string;
    phone?: string | null;
    tenantId?: string | null;
    approvalStatus?: ApprovalStatus;
  }) {
    if (input.tenantId) {
      const tenant = await this.tenantsRepo.findTenantById(input.tenantId);
      if (!tenant) throw new NotFoundException('Tenant not found');
    }
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    try {
      const { id } = await this.adminUsersRepo.createUser({
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        phone: input.phone,
        tenantId: input.tenantId,
        approvalStatus: input.approvalStatus ?? ApprovalStatus.Approved,
      });
      return { id };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('duplicate') || msg.includes('unique')) {
        throw new ConflictException('Email already exists');
      }
      throw err;
    }
  }

  async updateUser(
    id: string,
    input: { fullName?: string; phone?: string | null; tenantId?: string | null },
  ) {
    if (input.tenantId) {
      const tenant = await this.tenantsRepo.findTenantById(input.tenantId);
      if (!tenant) throw new NotFoundException('Tenant not found');
    }
    try {
      await this.adminUsersRepo.updateUser(id, input);
    } catch (err) {
      if (err instanceof Error && err.message === 'USER_NOT_FOUND') {
        throw new NotFoundException('User not found');
      }
      throw err;
    }
    if (input.tenantId !== undefined) {
      await this.authorizationService.invalidateForUser(id);
    }
  }

  async updateApprovalStatus(
    id: string,
    status: ApprovalStatus,
    reviewedBy: string,
    reason?: string | null,
  ) {
    const exists = await this.adminUsersRepo.userExists(id);
    if (!exists) throw new NotFoundException('User not found');
    await this.approvalRepo.updateStatus(id, status, {
      reviewedBy,
      rejectionReason: reason ?? null,
    });
  }

  async resetPassword(id: string, password: string) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      await this.adminUsersRepo.updatePasswordHash(id, passwordHash);
    } catch (err) {
      if (err instanceof Error && err.message === 'USER_NOT_FOUND') {
        throw new NotFoundException('User not found');
      }
      throw err;
    }
  }

  async softDeleteUser(id: string) {
    try {
      await this.adminUsersRepo.softDeleteUser(id);
    } catch (err) {
      if (err instanceof Error && err.message === 'USER_NOT_FOUND') {
        throw new NotFoundException('User not found');
      }
      throw err;
    }
    await this.authorizationService.invalidateForUser(id);
  }

  async setUserAccess(
    id: string,
    globalGroupIds: string[],
    extraPermissionKeys: string[],
  ) {
    const exists = await this.adminUsersRepo.userExists(id);
    if (!exists) throw new NotFoundException('User not found');
    const tenantGroupIds =
      await this.adminUsersRepo.getTenantScopedGroupIdsForUser(id);
    const groupIds = [...new Set([...tenantGroupIds, ...globalGroupIds])];
    try {
      await this.authorizationRepo.setUserAccess(id, groupIds, extraPermissionKeys);
    } catch (err) {
      if (err instanceof Error && err.message === 'INVALID_PERMISSION_GROUP_IDS') {
        throw new ConflictException('Invalid permission group ids');
      }
      if (err instanceof Error && err.message.startsWith('UNKNOWN_PERMISSION_KEYS')) {
        throw new ConflictException(err.message);
      }
      throw err;
    }
    await this.authorizationService.invalidateForUser(id);
    return this.authorizationRepo.getUserAccess(id);
  }
}
