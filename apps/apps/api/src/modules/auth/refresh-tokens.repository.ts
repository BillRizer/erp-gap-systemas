import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import type { IRefreshTokensRepository } from '@repo/domain';
import { RefreshTokenEntity } from './entities/refresh-token.entity';

@Injectable()
export class RefreshTokensRepository implements IRefreshTokensRepository {
  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly repo: Repository<RefreshTokenEntity>,
  ) {}

  async saveToken(params: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.repo.save(
      this.repo.create({
        userId: params.userId,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
      }),
    );
  }

  async findValidToken(
    tokenHash: string,
  ): Promise<{ userId: string; id: string } | null> {
    const now = new Date();
    const row = await this.repo.findOne({
      where: {
        tokenHash,
        revoked: false,
        expiresAt: MoreThan(now),
      },
    });
    if (!row) return null;
    return { userId: row.userId, id: row.id };
  }

  async revokeToken(id: string): Promise<void> {
    await this.repo.update(id, { revoked: true });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.repo.update({ userId }, { revoked: true });
  }
}
