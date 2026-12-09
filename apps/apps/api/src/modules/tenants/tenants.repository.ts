import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import type {
  FeatureRecord,
  FeatureWithPermissions,
  ITenantRepository,
  TenantRecord,
} from '@repo/domain';
import { ApprovalStatus } from '@repo/domain';
import { TenantEntity } from './entities/tenant.entity';
import { FeatureEntity } from './entities/feature.entity';
import { PermissionGroupEntity } from '../authorization/entities/permission-group.entity';
import { UserEntity } from '../users/entities/user.entity';
import { ProfileEntity } from '../users/entities/profile.entity';
import { UserApprovalStatusEntity } from '../users/entities/user-approval-status.entity';
import {
  assertKnownPermissionKeys,
  filterKnownPermissionKeys,
} from '../authorization/permission-catalog';

@Injectable()
export class TenantsRepository implements ITenantRepository {
  constructor(
    @InjectRepository(TenantEntity)
    private readonly tenantRepo: Repository<TenantEntity>,
    @InjectRepository(FeatureEntity)
    private readonly featureRepo: Repository<FeatureEntity>,
    @InjectRepository(PermissionGroupEntity)
    private readonly groupRepo: Repository<PermissionGroupEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  async listTenants(): Promise<TenantRecord[]> {
    const rows = await this.tenantRepo.find({ order: { slug: 'ASC' } });
    return rows.map((r) => this.toTenantRecord(r));
  }

  async findTenantById(id: string): Promise<TenantRecord | null> {
    const row = await this.tenantRepo.findOne({ where: { id } });
    return row ? this.toTenantRecord(row) : null;
  }

  async findTenantBySlug(slug: string): Promise<TenantRecord | null> {
    const row = await this.tenantRepo.findOne({ where: { slug } });
    return row ? this.toTenantRecord(row) : null;
  }

  async createTenant(input: { slug: string; name: string }): Promise<TenantRecord> {
    const saved = await this.tenantRepo.save(
      this.tenantRepo.create({ slug: input.slug, name: input.name }),
    );
    return this.toTenantRecord(saved);
  }

  async updateTenant(
    id: string,
    input: { slug?: string; name?: string },
  ): Promise<TenantRecord> {
    await this.tenantRepo.update({ id }, input);
    const row = await this.tenantRepo.findOneOrFail({ where: { id } });
    return this.toTenantRecord(row);
  }

  async listFeatures(): Promise<FeatureRecord[]> {
    const rows = await this.featureRepo.find({ order: { slug: 'ASC' } });
    return rows.map((r) => this.toFeatureRecord(r));
  }

  async findFeatureById(id: string): Promise<FeatureWithPermissions | null> {
    const row = await this.featureRepo.findOne({ where: { id } });
    if (!row) return null;
    const keys = await this.getFeaturePermissionKeys(id);
    return { ...this.toFeatureRecord(row), permissionKeys: keys };
  }

  async findFeatureBySlug(slug: string): Promise<FeatureWithPermissions | null> {
    const row = await this.featureRepo.findOne({ where: { slug } });
    if (!row) return null;
    const keys = await this.getFeaturePermissionKeys(row.id);
    return { ...this.toFeatureRecord(row), permissionKeys: keys };
  }

  async createFeature(input: {
    slug: string;
    name: string;
    description: string | null;
    permissionKeys: string[];
  }): Promise<FeatureWithPermissions> {
    assertKnownPermissionKeys(input.permissionKeys);
    const saved = await this.featureRepo.save(
      this.featureRepo.create({
        slug: input.slug,
        name: input.name,
        description: input.description,
      }),
    );
    await this.replaceFeaturePermissions(saved.id, input.permissionKeys);
    return { ...this.toFeatureRecord(saved), permissionKeys: input.permissionKeys.sort() };
  }

  async updateFeature(
    id: string,
    input: {
      slug?: string;
      name?: string;
      description?: string | null;
      permissionKeys?: string[];
    },
  ): Promise<FeatureWithPermissions> {
    const patch: Partial<FeatureEntity> = {};
    if (input.slug !== undefined) patch.slug = input.slug;
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = input.description;
    if (Object.keys(patch).length > 0) {
      await this.featureRepo.update({ id }, patch);
    }
    if (input.permissionKeys !== undefined) {
      assertKnownPermissionKeys(input.permissionKeys);
      await this.replaceFeaturePermissions(id, input.permissionKeys);
    }
    const row = await this.featureRepo.findOneOrFail({ where: { id } });
    const keys = await this.getFeaturePermissionKeys(id);
    return { ...this.toFeatureRecord(row), permissionKeys: keys };
  }

  async getTenantFeatureIds(tenantId: string): Promise<string[]> {
    const rows = await this.tenantRepo.manager.query<{ feature_id: string }[]>(
      `SELECT feature_id FROM tenant_features WHERE tenant_id = $1`,
      [tenantId],
    );
    return rows.map((r) => r.feature_id);
  }

  async setTenantFeatures(tenantId: string, featureIds: string[]): Promise<void> {
    if (featureIds.length > 0) {
      const n = await this.featureRepo.count({ where: { id: In(featureIds) } });
      if (n !== featureIds.length) throw new Error('INVALID_FEATURE_IDS');
    }
    await this.tenantRepo.manager.transaction(async (em) => {
      await em.query(`DELETE FROM tenant_features WHERE tenant_id = $1`, [tenantId]);
      for (const fid of featureIds) {
        await em.query(
          `INSERT INTO tenant_features (tenant_id, feature_id) VALUES ($1, $2)`,
          [tenantId, fid],
        );
      }
    });
  }

  async getTenantFeatures(tenantId: string): Promise<FeatureWithPermissions[]> {
    const ids = await this.getTenantFeatureIds(tenantId);
    if (ids.length === 0) return [];
    const features = await this.featureRepo.find({ where: { id: In(ids) }, order: { slug: 'ASC' } });
    const result: FeatureWithPermissions[] = [];
    for (const f of features) {
      const keys = await this.getFeaturePermissionKeys(f.id);
      result.push({ ...this.toFeatureRecord(f), permissionKeys: keys });
    }
    return result;
  }

  async listTenantGroups(tenantId: string) {
    const groups = await this.groupRepo.find({
      where: { tenantId },
      order: { slug: 'ASC' },
    });
    const result = [];
    for (const g of groups) {
      const featureIds = await this.getGroupFeatureIds(g.id);
      result.push({
        id: g.id,
        slug: g.slug,
        name: g.name,
        description: g.description,
        featureIds,
      });
    }
    return result;
  }

  async createTenantGroup(
    tenantId: string,
    input: { slug: string; name: string; description: string | null },
  ): Promise<{ id: string }> {
    const saved = await this.groupRepo.save(
      this.groupRepo.create({
        slug: input.slug,
        name: input.name,
        description: input.description,
        tenantId,
      }),
    );
    return { id: saved.id };
  }

  async updateTenantGroup(
    tenantId: string,
    groupId: string,
    input: { name?: string; description?: string | null },
  ): Promise<void> {
    const group = await this.groupRepo.findOne({ where: { id: groupId, tenantId } });
    if (!group) throw new Error('GROUP_NOT_FOUND');
    await this.groupRepo.update({ id: groupId }, input);
  }

  async setGroupFeatures(
    tenantId: string,
    groupId: string,
    featureIds: string[],
  ): Promise<void> {
    const group = await this.groupRepo.findOne({ where: { id: groupId, tenantId } });
    if (!group) throw new Error('GROUP_NOT_FOUND');

    const tenantFeatureIds = await this.getTenantFeatureIds(tenantId);
    const allowed = new Set(tenantFeatureIds);
    for (const fid of featureIds) {
      if (!allowed.has(fid)) throw new Error('FEATURE_NOT_IN_TENANT');
    }

    await this.groupRepo.manager.transaction(async (em) => {
      await em.query(
        `DELETE FROM permission_group_features WHERE permission_group_id = $1`,
        [groupId],
      );
      for (const fid of featureIds) {
        await em.query(
          `INSERT INTO permission_group_features (permission_group_id, feature_id) VALUES ($1, $2)`,
          [groupId, fid],
        );
      }
    });
  }

  async listTenantUsers(tenantId: string) {
    const rows = await this.userRepo.manager.query<
      {
        id: string;
        email: string;
        full_name: string;
        approval_status: string;
        is_tenant_admin: boolean;
      }[]
    >(
      `SELECT u.id, u.email, p.full_name, s.status AS approval_status, u.is_tenant_admin
       FROM users u
       INNER JOIN profiles p ON p.user_id = u.id
       INNER JOIN user_approval_status s ON s.user_id = u.id
       WHERE u.tenant_id = $1 AND s.deleted_at IS NULL
       ORDER BY u.email ASC`,
      [tenantId],
    );

    const userIds = rows.map((r) => r.id);
    const groupsByUser = await this.getUserGroupIdsForTenant(userIds, tenantId);

    return rows.map((r) => ({
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      approvalStatus: r.approval_status,
      isTenantAdmin: r.is_tenant_admin,
      groupIds: groupsByUser.get(r.id) ?? [],
    }));
  }

  async createTenantUser(
    tenantId: string,
    input: {
      email: string;
      passwordHash: string;
      fullName: string;
      phone?: string | null;
      isTenantAdmin?: boolean;
    },
  ): Promise<{ id: string }> {
    return this.userRepo.manager.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity);
      const profileRepo = manager.getRepository(ProfileEntity);
      const statusRepo = manager.getRepository(UserApprovalStatusEntity);

      const user = await userRepo.save(
        userRepo.create({
          email: input.email.toLowerCase().trim(),
          passwordHash: input.passwordHash,
          tenantId,
          isTenantAdmin: false,
        }),
      );
      if (input.isTenantAdmin) {
        await this.applyTenantAdmin(manager, tenantId, user.id);
      }
      await profileRepo.save(
        profileRepo.create({
          userId: user.id,
          fullName: input.fullName,
          phone: input.phone ?? null,
        }),
      );
      await statusRepo.save(
        statusRepo.create({
          userId: user.id,
          status: ApprovalStatus.Approved,
        }),
      );
      return { id: user.id };
    });
  }

  /** Troca o admin da empresa (apenas um). Dentro de transação. */
  async applyTenantAdmin(
    manager: EntityManager,
    tenantId: string,
    userId: string,
  ): Promise<void> {
    const target = await manager.query(
      `SELECT id FROM users WHERE id = $1 AND tenant_id = $2`,
      [userId, tenantId],
    );
    if (target.length === 0) throw new Error('USER_NOT_FOUND');
    const manGroup = await manager.query(
      `SELECT id FROM permission_groups WHERE slug = 'manager' AND tenant_id IS NULL`,
    );
    const prev: { id: string }[] = await manager.query(
      `SELECT id FROM users WHERE tenant_id = $1 AND is_tenant_admin = true AND id <> $2`,
      [tenantId, userId],
    );
    await manager.query(
      `UPDATE users SET is_tenant_admin = false, updated_at = now()
       WHERE tenant_id = $1 AND is_tenant_admin = true AND id <> $2`,
      [tenantId, userId],
    );
    await manager.query(
      `UPDATE users SET is_tenant_admin = true, updated_at = now() WHERE id = $1`,
      [userId],
    );
    if (manGroup.length > 0) {
      for (const p of prev) {
        await manager.query(
          `DELETE FROM user_permission_groups WHERE user_id = $1 AND permission_group_id = $2`,
          [p.id, manGroup[0].id],
        );
      }
      await manager.query(
        `INSERT INTO user_permission_groups (user_id, permission_group_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [userId, manGroup[0].id],
      );
    }
  }

  async setTenantAdmin(tenantId: string, userId: string): Promise<string[]> {
    return this.userRepo.manager.transaction(async (manager) => {
      const before: { id: string }[] = await manager.query(
        `SELECT id FROM users WHERE tenant_id = $1 AND is_tenant_admin = true`,
        [tenantId],
      );
      await this.applyTenantAdmin(manager, tenantId, userId);
      return [userId, ...before.map((b) => b.id)];
    });
  }

  async updateTenantUser(
    tenantId: string,
    userId: string,
    input: { fullName?: string; phone?: string | null },
  ): Promise<void> {
    const user = await this.userRepo.findOne({ where: { id: userId, tenantId } });
    if (!user) throw new Error('USER_NOT_FOUND');
    const patch: Partial<ProfileEntity> = {};
    if (input.fullName !== undefined) patch.fullName = input.fullName;
    if (input.phone !== undefined) patch.phone = input.phone;
    if (Object.keys(patch).length > 0) {
      await this.userRepo.manager.getRepository(ProfileEntity).update({ userId }, patch);
    }
  }

  async setUserGroups(tenantId: string, userId: string, groupIds: string[]): Promise<void> {
    const user = await this.userRepo.findOne({ where: { id: userId, tenantId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    if (groupIds.length > 0) {
      const n = await this.groupRepo.count({
        where: { id: In(groupIds), tenantId },
      });
      if (n !== groupIds.length) throw new Error('INVALID_GROUP_IDS');
    }

    await this.userRepo.manager.transaction(async (em) => {
      await em.query(
        `DELETE FROM user_permission_groups upg
         USING permission_groups pg
         WHERE upg.permission_group_id = pg.id
           AND upg.user_id = $1
           AND pg.tenant_id = $2`,
        [userId, tenantId],
      );
      for (const gid of groupIds) {
        await em.query(
          `INSERT INTO user_permission_groups (user_id, permission_group_id) VALUES ($1, $2)`,
          [userId, gid],
        );
      }
    });
  }

  async getUserTenantId(userId: string): Promise<string | null> {
    const row = await this.userRepo.findOne({
      where: { id: userId },
      select: ['tenantId'],
    });
    return row?.tenantId ?? null;
  }

  private async getFeaturePermissionKeys(featureId: string): Promise<string[]> {
    const rows = await this.featureRepo.manager.query<{ permission_key: string }[]>(
      `SELECT permission_key FROM feature_permissions WHERE feature_id = $1 ORDER BY 1`,
      [featureId],
    );
    return filterKnownPermissionKeys(rows.map((r) => r.permission_key));
  }

  private async replaceFeaturePermissions(
    featureId: string,
    permissionKeys: string[],
  ): Promise<void> {
    await this.featureRepo.manager.transaction(async (em) => {
      await em.query(`DELETE FROM feature_permissions WHERE feature_id = $1`, [featureId]);
      for (const key of permissionKeys) {
        await em.query(
          `INSERT INTO feature_permissions (feature_id, permission_key) VALUES ($1, $2)`,
          [featureId, key],
        );
      }
    });
  }

  private async getGroupFeatureIds(groupId: string): Promise<string[]> {
    const rows = await this.groupRepo.manager.query<{ feature_id: string }[]>(
      `SELECT feature_id FROM permission_group_features WHERE permission_group_id = $1`,
      [groupId],
    );
    return rows.map((r) => r.feature_id);
  }

  private async getUserGroupIdsForTenant(
    userIds: string[],
    tenantId: string,
  ): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (userIds.length === 0) return map;
    const rows = await this.groupRepo.manager.query<
      { user_id: string; permission_group_id: string }[]
    >(
      `SELECT upg.user_id, upg.permission_group_id
       FROM user_permission_groups upg
       INNER JOIN permission_groups pg ON pg.id = upg.permission_group_id
       WHERE upg.user_id = ANY($1::uuid[]) AND pg.tenant_id = $2`,
      [userIds, tenantId],
    );
    for (const uid of userIds) {
      map.set(uid, []);
    }
    for (const r of rows) {
      const list = map.get(r.user_id) ?? [];
      list.push(r.permission_group_id);
      map.set(r.user_id, list);
    }
    return map;
  }

  private toTenantRecord(row: TenantEntity): TenantRecord {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private toFeatureRecord(row: FeatureEntity): FeatureRecord {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
