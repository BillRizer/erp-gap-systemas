import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository, getDataSourceToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type {
  IUsersRepository,
  UserRecord,
  CreateUserWithProfileInput,
} from '@repo/domain';
import { UserEntity } from './entities/user.entity';
import { ProfileEntity } from './entities/profile.entity';
import { UserApprovalStatusEntity } from './entities/user-approval-status.entity';
import { ApprovalStatus } from './entities/enums';

@Injectable()
export class UsersRepository implements IUsersRepository {
  constructor(
    @Inject(getDataSourceToken())
    private readonly dataSource: DataSource,
    @InjectRepository(UserEntity)
    private readonly repo: Repository<UserEntity>,
  ) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.repo.findOne({ where: { email } });
    return row ? this.toRecord(row) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : null;
  }

  async findByNormalizedPhone(phone: string): Promise<UserRecord | null> {
    const digits = phone.replace(/\D/g, '');
    const row = await this.repo
      .createQueryBuilder('u')
      .innerJoin('profiles', 'p', 'p.user_id = u.id')
      .where("REGEXP_REPLACE(p.phone, '[^0-9]', '', 'g') = :digits", { digits })
      .select(['u.id', 'u.email', 'u.passwordHash'])
      .getOne();
    return row ? this.toRecord(row) : null;
  }

  /**
   * Returns the user only when the same user has both this email and this phone.
   * Returns null if email and phone belong to different users or no user.
   */
  async findSingleUserByEmailAndPhone(
    email: string,
    phone: string,
  ): Promise<UserRecord | null> {
    const normalizedEmail = email.toLowerCase().trim();
    const digits = phone.replace(/\D/g, '');
    const row = await this.repo
      .createQueryBuilder('u')
      .innerJoin('profiles', 'p', 'p.user_id = u.id')
      .where('u.email = :email', { email: normalizedEmail })
      .andWhere("REGEXP_REPLACE(COALESCE(p.phone, ''), '[^0-9]', '', 'g') = :digits", {
        digits,
      })
      .select(['u.id', 'u.email', 'u.passwordHash'])
      .getOne();
    return row ? this.toRecord(row) : null;
  }

  async create(data: {
    email: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    const entity = this.repo.create({
      email: data.email,
      passwordHash: data.passwordHash,
    });
    const saved = await this.repo.save(entity);
    return this.toRecord(saved);
  }

  async createUserWithProfileAndStatus(
    data: CreateUserWithProfileInput,
  ): Promise<UserRecord> {
    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity);
      const profileRepo = manager.getRepository(ProfileEntity);
      const statusRepo = manager.getRepository(UserApprovalStatusEntity);
      const userEntity = userRepo.create({
        email: data.email,
        passwordHash: data.passwordHash,
        tenantId: data.tenantId ?? null,
      });
      const user = await userRepo.save(userEntity);
      await profileRepo.save(
        profileRepo.create({
          userId: user.id,
          fullName: data.fullName,
          phone: data.phone ?? null,
        }),
      );
      await statusRepo.save(
        statusRepo.create({
          userId: user.id,
          status: data.approvalStatus as ApprovalStatus,
        }),
      );
      return this.toRecord(user);
    });
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.repo.update(userId, { passwordHash });
  }

  async markFirstAccess(userId: string): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update(UserEntity)
      .set({ firstAccessAt: () => 'NOW()' })
      .where('id = :userId', { userId })
      .andWhere('first_access_at IS NULL')
      .execute();
  }

  async findActiveUserByPhone(phone: string): Promise<UserEntity | null> {
    const digits = phone.replace(/\D/g, '');
    return this.repo
      .createQueryBuilder('u')
      .innerJoin('profiles', 'p', 'p.user_id = u.id')
      .where("REGEXP_REPLACE(p.phone, '[^0-9]', '', 'g') = :digits", { digits })
      .andWhere('u.first_access_at IS NOT NULL')
      .getOne();
  }

  private toRecord(row: UserEntity): UserRecord {
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.passwordHash,
      tenantId: row.tenantId ?? null,
    };
  }
}
