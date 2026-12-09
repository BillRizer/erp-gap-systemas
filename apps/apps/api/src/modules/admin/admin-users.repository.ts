import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApprovalStatus } from '@repo/domain';
import { UserEntity } from '../users/entities/user.entity';
import { ProfileEntity } from '../users/entities/profile.entity';
import { UserApprovalStatusEntity } from '../users/entities/user-approval-status.entity';
import { ApprovalStatus as EntityApprovalStatus } from '../users/entities/enums';

export interface AdminUserListItem {
  id: string;
  email: string;
  fullName: string;
  approvalStatus: string;
  tenantId: string | null;
  tenantSlug: string | null;
  groupIds: string[];
}

export interface AdminUserDetail extends AdminUserListItem {
  phone: string | null;
  createdAt: string;
}

@Injectable()
export class AdminUsersRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  async listUsers(): Promise<AdminUserListItem[]> {
    const rows = await this.userRepo.manager.query<
      {
        id: string;
        email: string;
        full_name: string;
        approval_status: string;
        tenant_id: string | null;
        tenant_slug: string | null;
      }[]
    >(
      `SELECT u.id, u.email, p.full_name, s.status AS approval_status,
              u.tenant_id, t.slug AS tenant_slug
       FROM users u
       INNER JOIN profiles p ON p.user_id = u.id
       INNER JOIN user_approval_status s ON s.user_id = u.id
       LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE s.deleted_at IS NULL
       ORDER BY u.email ASC`,
    );

    const userIds = rows.map((r) => r.id);
    const groupsByUser = await this.getUserGroupIds(userIds);

    return rows.map((r) => ({
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      approvalStatus: r.approval_status,
      tenantId: r.tenant_id,
      tenantSlug: r.tenant_slug,
      groupIds: groupsByUser.get(r.id) ?? [],
    }));
  }

  async getUserById(userId: string): Promise<AdminUserDetail | null> {
    const rows = await this.userRepo.manager.query<
      {
        id: string;
        email: string;
        full_name: string;
        phone: string | null;
        approval_status: string;
        tenant_id: string | null;
        tenant_slug: string | null;
        created_at: Date;
      }[]
    >(
      `SELECT u.id, u.email, p.full_name, p.phone, s.status AS approval_status,
              u.tenant_id, t.slug AS tenant_slug, u.created_at
       FROM users u
       INNER JOIN profiles p ON p.user_id = u.id
       INNER JOIN user_approval_status s ON s.user_id = u.id
       LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE u.id = $1 AND s.deleted_at IS NULL`,
      [userId],
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    const groupsByUser = await this.getUserGroupIds([userId]);
    return {
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      phone: r.phone,
      approvalStatus: r.approval_status,
      tenantId: r.tenant_id,
      tenantSlug: r.tenant_slug,
      groupIds: groupsByUser.get(userId) ?? [],
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async createUser(input: {
    email: string;
    passwordHash: string;
    fullName: string;
    phone?: string | null;
    tenantId?: string | null;
    approvalStatus?: ApprovalStatus;
  }): Promise<{ id: string }> {
    return this.userRepo.manager.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity);
      const profileRepo = manager.getRepository(ProfileEntity);
      const statusRepo = manager.getRepository(UserApprovalStatusEntity);

      const user = await userRepo.save(
        userRepo.create({
          email: input.email.toLowerCase().trim(),
          passwordHash: input.passwordHash,
          tenantId: input.tenantId ?? null,
        }),
      );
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
          status: (input.approvalStatus ?? ApprovalStatus.Approved) as EntityApprovalStatus,
        }),
      );
      return { id: user.id };
    });
  }

  async updateUser(
    userId: string,
    input: {
      fullName?: string;
      phone?: string | null;
      tenantId?: string | null;
    },
  ): Promise<void> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    if (input.tenantId !== undefined) {
      await this.userRepo.update({ id: userId }, { tenantId: input.tenantId });
    }

    const patch: Partial<ProfileEntity> = {};
    if (input.fullName !== undefined) patch.fullName = input.fullName;
    if (input.phone !== undefined) patch.phone = input.phone;
    if (Object.keys(patch).length > 0) {
      await this.userRepo.manager
        .getRepository(ProfileEntity)
        .update({ userId }, patch);
    }
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    const result = await this.userRepo.update({ id: userId }, { passwordHash });
    if (result.affected === 0) throw new Error('USER_NOT_FOUND');
  }

  async softDeleteUser(userId: string): Promise<void> {
    const statusRepo = this.userRepo.manager.getRepository(UserApprovalStatusEntity);
    const result = await statusRepo.update({ userId }, { deletedAt: new Date() });
    if (result.affected === 0) throw new Error('USER_NOT_FOUND');
  }

  async userExists(userId: string): Promise<boolean> {
    const n = await this.userRepo.count({ where: { id: userId } });
    return n > 0;
  }

  /** Group memberships scoped to a tenant (preserved when admin edits global groups). */
  async getTenantScopedGroupIdsForUser(userId: string): Promise<string[]> {
    const rows = await this.userRepo.manager.query<{ permission_group_id: string }[]>(
      `SELECT upg.permission_group_id
       FROM user_permission_groups upg
       INNER JOIN permission_groups pg ON pg.id = upg.permission_group_id
       WHERE upg.user_id = $1 AND pg.tenant_id IS NOT NULL`,
      [userId],
    );
    return rows.map((r) => r.permission_group_id);
  }

  private async getUserGroupIds(userIds: string[]): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (userIds.length === 0) return map;
    const rows = await this.userRepo.manager.query<
      { user_id: string; permission_group_id: string }[]
    >(
      `SELECT user_id, permission_group_id
       FROM user_permission_groups
       WHERE user_id = ANY($1::uuid[])`,
      [userIds],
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
}
