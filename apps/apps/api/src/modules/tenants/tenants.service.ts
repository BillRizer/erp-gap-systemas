import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { TenantsRepository } from './tenants.repository';
import { AuthorizationService } from '../authorization/authorization.service';
import { AuthorizationRepository } from '../authorization/authorization.repository';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { paginateArray } from '../../common/helpers/paginate';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class TenantsService {
  constructor(
    private readonly tenantsRepo: TenantsRepository,
    private readonly authorizationService: AuthorizationService,
    private readonly authorizationRepo: AuthorizationRepository,
  ) {}

  async listTenants(query: ListQueryDto) {
    const tenants = await this.tenantsRepo.listTenants();
    return paginateArray(tenants, query, ['slug', 'name']);
  }

  async createTenant(input: { slug: string; name: string }) {
    const existing = await this.tenantsRepo.findTenantBySlug(input.slug);
    if (existing) throw new ConflictException('Tenant slug already exists');
    return this.tenantsRepo.createTenant(input);
  }

  async updateTenant(id: string, input: { slug?: string; name?: string }) {
    const tenant = await this.tenantsRepo.findTenantById(id);
    if (!tenant) throw new NotFoundException('Tenant not found');
    if (input.slug && input.slug !== tenant.slug) {
      const clash = await this.tenantsRepo.findTenantBySlug(input.slug);
      if (clash) throw new ConflictException('Tenant slug already exists');
    }
    return this.tenantsRepo.updateTenant(id, input);
  }

  async getTenantFeatures(tenantId: string, query: ListQueryDto) {
    const features = await this.tenantsRepo.getTenantFeatures(tenantId);
    return paginateArray(features, query, ['slug', 'name']);
  }

  async setTenantFeatures(tenantId: string, featureIds: string[]) {
    const tenant = await this.tenantsRepo.findTenantById(tenantId);
    if (!tenant) throw new NotFoundException('Tenant not found');
    try {
      await this.tenantsRepo.setTenantFeatures(tenantId, featureIds);
    } catch (err) {
      if (err instanceof Error && err.message === 'INVALID_FEATURE_IDS') {
        throw new BadRequestException('Invalid feature ids');
      }
      throw err;
    }
    await this.invalidateTenantUsers(tenantId);
    return this.tenantsRepo.getTenantFeatures(tenantId);
  }

  async listFeatures(query: ListQueryDto) {
    const features = await this.tenantsRepo.listFeatures();
    return paginateArray(features, query, ['slug', 'name']);
  }

  async listTenantUsers(tenantId: string, query: ListQueryDto) {
    const users = await this.tenantsRepo.listTenantUsers(tenantId);
    return paginateArray(users, query, ['email', 'fullName']);
  }

  async createTenantUser(
    tenantId: string,
    input: {
      email: string;
      password: string;
      fullName: string;
      phone?: string | null;
      isTenantAdmin?: boolean;
    },
  ) {
    if (!(await this.tenantsRepo.findTenantById(tenantId))) {
      throw new NotFoundException('Tenant not found');
    }
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    try {
      const { id } = await this.tenantsRepo.createTenantUser(tenantId, {
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        phone: input.phone,
        isTenantAdmin: input.isTenantAdmin,
      });
      await this.authorizationService.invalidateForUser(id);
      return { id };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('duplicate') || msg.includes('unique')) {
        throw new ConflictException('Email already exists');
      }
      throw err;
    }
  }

  /** Define o único admin da empresa (substitui o anterior). */
  async setTenantAdmin(tenantId: string, userId: string) {
    try {
      const affected = await this.tenantsRepo.setTenantAdmin(tenantId, userId);
      await Promise.all(affected.map((id) => this.authorizationService.invalidateForUser(id)));
      return { ok: true };
    } catch (err) {
      if (err instanceof Error && err.message === 'USER_NOT_FOUND') {
        throw new NotFoundException('User not found in this tenant');
      }
      throw err;
    }
  }

  async updateTenantUser(
    tenantId: string,
    userId: string,
    input: { fullName?: string; phone?: string | null },
  ) {
    try {
      await this.tenantsRepo.updateTenantUser(tenantId, userId, input);
    } catch (err) {
      if (err instanceof Error && err.message === 'USER_NOT_FOUND') {
        throw new NotFoundException('User not found');
      }
      throw err;
    }
    await this.authorizationService.invalidateForUser(userId);
  }

  async setUserGroups(tenantId: string, userId: string, groupIds: string[]) {
    try {
      await this.tenantsRepo.setUserGroups(tenantId, userId, groupIds);
    } catch (err) {
      if (err instanceof Error) {
        if (err.message === 'USER_NOT_FOUND') throw new NotFoundException('User not found');
        if (err.message === 'INVALID_GROUP_IDS') {
          throw new BadRequestException('Invalid group ids');
        }
      }
      throw err;
    }
    await this.authorizationService.invalidateForUser(userId);
    return { ok: true };
  }

  async listTenantGroups(tenantId: string, query: ListQueryDto) {
    const groups = await this.tenantsRepo.listTenantGroups(tenantId);
    return paginateArray(groups, query, ['slug', 'name']);
  }

  async createTenantGroup(
    tenantId: string,
    input: { slug: string; name: string; description?: string | null },
  ) {
    try {
      return await this.tenantsRepo.createTenantGroup(tenantId, {
        slug: input.slug,
        name: input.name,
        description: input.description ?? null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('duplicate') || msg.includes('unique')) {
        throw new ConflictException('Group slug already exists in tenant');
      }
      throw err;
    }
  }

  async updateTenantGroup(
    tenantId: string,
    groupId: string,
    input: { name?: string; description?: string | null },
  ) {
    try {
      await this.tenantsRepo.updateTenantGroup(tenantId, groupId, input);
    } catch (err) {
      if (err instanceof Error && err.message === 'GROUP_NOT_FOUND') {
        throw new NotFoundException('Group not found');
      }
      throw err;
    }
    await this.authorizationService.invalidateForGroup(groupId);
  }

  async setGroupFeatures(tenantId: string, groupId: string, featureIds: string[]) {
    try {
      await this.tenantsRepo.setGroupFeatures(tenantId, groupId, featureIds);
    } catch (err) {
      if (err instanceof Error) {
        if (err.message === 'GROUP_NOT_FOUND') throw new NotFoundException('Group not found');
        if (err.message === 'FEATURE_NOT_IN_TENANT') {
          throw new BadRequestException('Feature not available for tenant');
        }
      }
      throw err;
    }
    await this.authorizationService.invalidateForGroup(groupId);
    return { ok: true };
  }

  async getAvailableTenantFeatures(tenantId: string, query: ListQueryDto) {
    const features = await this.tenantsRepo.getTenantFeatures(tenantId);
    return paginateArray(features, query, ['slug', 'name']);
  }

  private async invalidateTenantUsers(tenantId: string) {
    const users = await this.tenantsRepo.listTenantUsers(tenantId);
    await this.authorizationService.invalidateForUsers(users.map((u) => u.id));
  }
}
