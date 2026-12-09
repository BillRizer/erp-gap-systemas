import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { IProfilesRepository, ProfileRecord } from '@repo/domain';
import { ProfileEntity } from './entities/profile.entity';

@Injectable()
export class ProfilesRepository implements IProfilesRepository {
  constructor(
    @InjectRepository(ProfileEntity)
    private readonly repo: Repository<ProfileEntity>,
  ) {}

  async create(data: {
    userId: string;
    fullName: string;
    phone?: string | null;
  }): Promise<ProfileRecord> {
    const entity = this.repo.create({
      userId: data.userId,
      fullName: data.fullName,
      phone: data.phone ?? null,
    });
    const saved = await this.repo.save(entity);
    return this.toRecord(saved);
  }

  async findByUserId(userId: string): Promise<ProfileRecord | null> {
    const row = await this.repo.findOne({ where: { userId } });
    return row ? this.toRecord(row) : null;
  }

  async setPhoneValidatedAt(userId: string, at: Date): Promise<void> {
    await this.repo.update({ userId }, { phoneValidatedAt: at });
  }

  async updateTheme(userId: string, theme: Record<string, unknown> | null): Promise<void> {
    await this.repo.update({ userId }, { theme });
  }

  async updateBrandImage(userId: string, url: string): Promise<void> {
    await this.repo.update({ userId }, { brandImage: url });
  }

  async updateProfileImage(userId: string, url: string): Promise<void> {
    await this.repo.update({ userId }, { profileImage: url });
  }

  async updateProfile(
    userId: string,
    data: {
      fullName?: string;
      phone?: string | null;
      companyWebsite?: string | null;
      companyName?: string | null;
      companySlogan?: string | null;
    },
  ): Promise<void> {
    const updates: Partial<ProfileEntity> = {};
    if (data.fullName !== undefined) updates.fullName = data.fullName;
    if (data.phone !== undefined) updates.phone = data.phone ?? null;
    if (data.companyWebsite !== undefined) updates.companyWebsite = data.companyWebsite ?? null;
    if (data.companyName !== undefined) updates.companyName = data.companyName ?? null;
    if (data.companySlogan !== undefined) updates.companySlogan = data.companySlogan ?? null;
    if (Object.keys(updates).length > 0) {
      await this.repo.update({ userId }, updates);
    }
  }

  private toRecord(row: ProfileEntity): ProfileRecord {
    return {
      id: row.id,
      userId: row.userId,
      fullName: row.fullName,
      phone: row.phone,
      phoneValidatedAt: row.phoneValidatedAt ?? null,
      theme: row.theme,
      brandImage: row.brandImage ?? null,
      profileImage: row.profileImage ?? null,
      companyWebsite: row.companyWebsite ?? null,
      companyName: row.companyName ?? null,
      companySlogan: row.companySlogan ?? null,
    };
  }
}
