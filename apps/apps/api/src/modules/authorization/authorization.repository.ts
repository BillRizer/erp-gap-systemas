import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import type {
  AuthGroupSummary,
  IAuthorizationRepository,
  PermissionGroupRecord,
  PermissionRecord,
  UserAccessRecord,
  UserEffectivePermissions,
} from '@repo/domain';
import { PermissionGroupEntity } from './entities/permission-group.entity';
import { UserPermissionGroupEntity } from './entities/user-permission-group.entity';
import { UserPermissionEntity } from './entities/user-permission.entity';
import {
  assertKnownPermissionKeys,
  filterKnownPermissionKeys,
  listPermissionCatalogSorted,
} from './permission-catalog';

const AUTHZ_COMPUTE_VERSION = 3;

@Injectable()
export class AuthorizationRepository implements IAuthorizationRepository {
  constructor(
    @InjectRepository(PermissionGroupEntity)
    private readonly groupRepo: Repository<PermissionGroupEntity>,
    @InjectRepository(UserPermissionGroupEntity)
    private readonly userGroupRepo: Repository<UserPermissionGroupEntity>,
    @InjectRepository(UserPermissionEntity)
    private readonly userPermRepo: Repository<UserPermissionEntity>,
  ) {}

  async computeEffectivePermissionsFromDb(userId: string): Promise<UserEffectivePermissions> {
    const groups = await this.groupRepo
      .createQueryBuilder('pg')
      .innerJoin('user_permission_groups', 'upg', 'upg.permission_group_id = pg.id')
      .where('upg.user_id = :userId', { userId })
      .select(['pg.id AS id', 'pg.slug AS slug', 'pg.name AS name'])
      .getRawMany<{ id: string; slug: string; name: string }>();

    const groupRows: AuthGroupSummary[] = groups.map((g) => ({
      id: g.id,
      slug: g.slug,
      name: g.name,
    }));

    const permRows = await this.groupRepo.manager.query<{ key: string }[]>(
      `SELECT DISTINCT x.key AS key FROM (
         SELECT pgp.permission_key AS key
         FROM user_permission_groups upg
         INNER JOIN permission_groups pg ON pg.id = upg.permission_group_id
         INNER JOIN permission_group_permissions pgp ON pgp.permission_group_id = upg.permission_group_id
         WHERE upg.user_id = $1 AND pg.tenant_id IS NULL
         UNION
         SELECT fp.permission_key AS key
         FROM user_permission_groups upg
         INNER JOIN permission_groups pg ON pg.id = upg.permission_group_id
         INNER JOIN permission_group_features pgf ON pgf.permission_group_id = upg.permission_group_id
         INNER JOIN feature_permissions fp ON fp.feature_id = pgf.feature_id
         WHERE upg.user_id = $1 AND pg.tenant_id IS NOT NULL
         UNION
         SELECT fp.permission_key AS key
         FROM users au
         INNER JOIN tenant_features tf ON tf.tenant_id = au.tenant_id
         INNER JOIN feature_permissions fp ON fp.feature_id = tf.feature_id
         WHERE au.id = $1 AND au.is_tenant_admin = true
         UNION
         SELECT up.permission_key AS key
         FROM user_permissions up
         WHERE up.user_id = $1
       ) AS x
       ORDER BY 1`,
      [userId],
    );

    const permissions = filterKnownPermissionKeys(permRows.map((r) => r.key));

    const tenantRow = await this.groupRepo.manager.query<
      { tenant_id: string | null; tenant_slug: string | null }[]
    >(
      `SELECT u.tenant_id, t.slug AS tenant_slug
       FROM users u
       LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE u.id = $1`,
      [userId],
    );
    const tenant = tenantRow[0];

    return {
      groups: groupRows,
      permissions,
      tenantId: tenant?.tenant_id ?? null,
      tenantSlug: tenant?.tenant_slug ?? null,
      computedAt: new Date().toISOString(),
      version: AUTHZ_COMPUTE_VERSION,
    };
  }

  async listPermissionsCatalog(): Promise<PermissionRecord[]> {
    return listPermissionCatalogSorted().map((e) => ({
      key: e.key,
      description: e.description,
    }));
  }

  async listGroups(tenantId?: string | null): Promise<PermissionGroupRecord[]> {
    const qb = this.groupRepo.createQueryBuilder('pg').orderBy('pg.slug', 'ASC');
    if (tenantId === null) {
      qb.where('pg.tenant_id IS NULL');
    } else if (tenantId !== undefined) {
      qb.where('pg.tenant_id = :tenantId', { tenantId });
    }
    const groups = await qb.getMany();
    const groupIds = groups.map((g) => g.id);
    if (groupIds.length === 0) return [];

    const permLinks = await this.groupRepo.manager.query<
      { permission_group_id: string; permission_key: string }[]
    >(
      `SELECT permission_group_id, permission_key
       FROM permission_group_permissions
       WHERE permission_group_id = ANY($1::uuid[])`,
      [groupIds],
    );

    const featurePermLinks = await this.groupRepo.manager.query<
      { permission_group_id: string; permission_key: string }[]
    >(
      `SELECT pgf.permission_group_id, fp.permission_key
       FROM permission_group_features pgf
       INNER JOIN feature_permissions fp ON fp.feature_id = pgf.feature_id
       WHERE pgf.permission_group_id = ANY($1::uuid[])`,
      [groupIds],
    );

    const keysByGroup = new Map<string, string[]>();
    for (const row of [...permLinks, ...featurePermLinks]) {
      const list = keysByGroup.get(row.permission_group_id) ?? [];
      list.push(row.permission_key);
      keysByGroup.set(row.permission_group_id, list);
    }

    return groups.map((g) => ({
      id: g.id,
      slug: g.slug,
      name: g.name,
      description: g.description,
      permissionKeys: filterKnownPermissionKeys(keysByGroup.get(g.id) ?? []).sort(),
    }));
  }

  async createGroup(input: {
    slug: string;
    name: string;
    description: string | null;
    permissionKeys: string[];
    tenantId?: string | null;
  }): Promise<{ id: string }> {
    const saved = await this.groupRepo.save(
      this.groupRepo.create({
        slug: input.slug,
        name: input.name,
        description: input.description,
        tenantId: input.tenantId ?? null,
      }),
    );
    if (input.permissionKeys.length > 0) {
      await this.replaceGroupPermissions(saved.id, input.permissionKeys);
    }
    return { id: saved.id };
  }

  async updateGroup(
    groupId: string,
    input: {
      name?: string;
      description?: string | null;
      permissionKeys?: string[];
    },
  ): Promise<void> {
    const patch: Partial<PermissionGroupEntity> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = input.description;
    if (Object.keys(patch).length > 0) {
      await this.groupRepo.update({ id: groupId }, patch);
    }
    if (input.permissionKeys !== undefined) {
      await this.replaceGroupPermissions(groupId, input.permissionKeys);
    }
  }

  private async replaceGroupPermissions(
    groupId: string,
    permissionKeys: string[],
  ): Promise<void> {
    if (permissionKeys.length > 0) {
      assertKnownPermissionKeys(permissionKeys);
    }
    await this.groupRepo.manager.transaction(async (em) => {
      await em.query(
        `DELETE FROM permission_group_permissions WHERE permission_group_id = $1`,
        [groupId],
      );
      if (permissionKeys.length === 0) return;
      const values = permissionKeys.map((_, i) => `($1, $${i + 2})`).join(', ');
      const params: unknown[] = [groupId, ...permissionKeys];
      await em.query(
        `INSERT INTO permission_group_permissions (permission_group_id, permission_key) VALUES ${values} ON CONFLICT DO NOTHING`,
        params,
      );
    });
  }

  async getUserAccess(userId: string): Promise<UserAccessRecord> {
    const groups = await this.groupRepo
      .createQueryBuilder('pg')
      .innerJoin('user_permission_groups', 'upg', 'upg.permission_group_id = pg.id')
      .where('upg.user_id = :userId', { userId })
      .select(['pg.id AS id', 'pg.slug AS slug', 'pg.name AS name'])
      .getRawMany<{ id: string; slug: string; name: string }>();

    const extraRows = await this.userPermRepo.find({
      where: { userId },
      select: ['permissionKey'],
      order: { permissionKey: 'ASC' },
    });

    return {
      userId,
      groups: groups.map((g) => ({ id: g.id, slug: g.slug, name: g.name })),
      extraPermissionKeys: filterKnownPermissionKeys(
        extraRows.map((e) => e.permissionKey),
      ),
    };
  }

  async setUserAccess(
    userId: string,
    groupIds: string[],
    extraPermissionKeys: string[],
  ): Promise<void> {
    if (groupIds.length > 0) {
      const n = await this.groupRepo.count({ where: { id: In(groupIds) } });
      if (n !== groupIds.length) {
        throw new Error('INVALID_PERMISSION_GROUP_IDS');
      }
    }
    if (extraPermissionKeys.length > 0) {
      assertKnownPermissionKeys(extraPermissionKeys);
    }

    await this.groupRepo.manager.transaction(async (em) => {
      await em.query(`DELETE FROM user_permission_groups WHERE user_id = $1`, [userId]);
      await em.query(`DELETE FROM user_permissions WHERE user_id = $1`, [userId]);
      for (const gid of groupIds) {
        await em.query(
          `INSERT INTO user_permission_groups (user_id, permission_group_id) VALUES ($1, $2)`,
          [userId, gid],
        );
      }
      for (const key of extraPermissionKeys) {
        await em.query(
          `INSERT INTO user_permissions (user_id, permission_key) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [userId, key],
        );
      }
    });
  }

  async addUserToGroupBySlug(userId: string, groupSlug: string): Promise<void> {
    const group = await this.groupRepo.findOne({
      where: { slug: groupSlug, tenantId: IsNull() },
    });
    if (!group) throw new Error('GROUP_NOT_FOUND');
    await this.groupRepo.manager.query(
      `INSERT INTO user_permission_groups (user_id, permission_group_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [userId, group.id],
    );
  }

  async findUserIdsByGroupId(groupId: string): Promise<string[]> {
    const rows = await this.userGroupRepo.find({
      where: { permissionGroupId: groupId },
      select: ['userId'],
    });
    return rows.map((r) => r.userId);
  }

  async userHasAdminGroup(userId: string): Promise<boolean> {
    const n = await this.userGroupRepo
      .createQueryBuilder('upg')
      .innerJoin('permission_groups', 'pg', 'pg.id = upg.permission_group_id')
      .where('upg.user_id = :userId AND pg.slug = :slug', {
        userId,
        slug: 'admin',
      })
      .getCount();
    return n > 0;
  }

  async listGroupsByUserIds(
    userIds: string[],
  ): Promise<{ userId: string; groups: AuthGroupSummary[] }[]> {
    if (userIds.length === 0) return [];
    const rows = await this.groupRepo
      .createQueryBuilder('pg')
      .innerJoin('user_permission_groups', 'upg', 'upg.permission_group_id = pg.id')
      .where('upg.user_id IN (:...userIds)', { userIds })
      .select([
        'upg.user_id AS user_id',
        'pg.id AS id',
        'pg.slug AS slug',
        'pg.name AS name',
      ])
      .getRawMany<{ user_id: string; id: string; slug: string; name: string }>();

    const map = new Map<string, AuthGroupSummary[]>();
    for (const uid of userIds) {
      map.set(uid, []);
    }
    for (const r of rows) {
      const list = map.get(r.user_id) ?? [];
      list.push({ id: r.id, slug: r.slug, name: r.name });
      map.set(r.user_id, list);
    }
    return userIds.map((userId) => ({
      userId,
      groups: map.get(userId) ?? [],
    }));
  }
}
