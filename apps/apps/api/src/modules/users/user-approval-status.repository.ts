import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { IUserApprovalStatusRepository } from '@repo/domain';
import { ApprovalStatus } from '@repo/domain';
import { UserApprovalStatusEntity } from './entities/user-approval-status.entity';
import { ApprovalStatus as EntityApprovalStatus } from './entities/enums';

@Injectable()
export class UserApprovalStatusRepository
  implements IUserApprovalStatusRepository
{
  constructor(
    @InjectRepository(UserApprovalStatusEntity)
    private readonly repo: Repository<UserApprovalStatusEntity>,
  ) {}

  async getByUserId(
    userId: string,
  ): Promise<{ status: ApprovalStatus; isSoftDeleted?: boolean } | null> {
    const row = await this.repo.findOne({
      where: { userId },
      withDeleted: true,
    });
    if (!row) return null;
    if (row.deletedAt) {
      return { status: row.status as ApprovalStatus, isSoftDeleted: true };
    }
    return { status: row.status as ApprovalStatus };
  }

  async create(userId: string, status: ApprovalStatus): Promise<void> {
    await this.repo.save(
      this.repo.create({
        userId,
        status: status as EntityApprovalStatus,
      }),
    );
  }

  async updateStatus(
    userId: string,
    status: ApprovalStatus,
    opts?: { reviewedBy?: string; rejectionReason?: string | null },
  ): Promise<void> {
    const update: Partial<UserApprovalStatusEntity> = {
      status: status as EntityApprovalStatus,
      reviewedAt: new Date(),
      reviewedBy: opts?.reviewedBy ?? null,
      rejectionReason: opts?.rejectionReason ?? null,
    };
    await this.repo.update({ userId }, update);
  }

  async updateSoftDelete(userId: string, deletedAt: Date | null): Promise<void> {
    await this.repo.update({ userId }, { deletedAt });
  }
}
