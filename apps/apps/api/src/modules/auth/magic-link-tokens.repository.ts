import { Injectable, Inject } from '@nestjs/common';
import Redis from 'ioredis';
import type { IMagicLinkTokensRepository } from '@repo/domain';
import { REDIS_CLIENT } from '../../redis/redis.provider';

const KEY_PREFIX = 'magic_link:';
const USER_KEY_PREFIX = 'magic_link_user:';

@Injectable()
export class MagicLinkTokensRepository implements IMagicLinkTokensRepository {
  constructor(
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  async save(params: {
    tokenHash: string;
    userId: string;
    ttlSeconds: number;
  }): Promise<void> {
    const hashKey = KEY_PREFIX + params.tokenHash;
    const userKey = USER_KEY_PREFIX + params.userId;
    const pipeline = this.redis.pipeline();
    pipeline.set(hashKey, params.userId, 'EX', params.ttlSeconds);
    pipeline.set(userKey, params.tokenHash, 'EX', params.ttlSeconds);
    await pipeline.exec();
  }

  async findAndConsume(tokenHash: string): Promise<string | null> {
    const hashKey = KEY_PREFIX + tokenHash;
    const userId = await this.redis.getdel(hashKey);
    return userId ?? null;
  }

  async deleteByUserId(userId: string): Promise<void> {
    const userKey = USER_KEY_PREFIX + userId;
    const hash = await this.redis.get(userKey);
    if (hash) {
      const pipeline = this.redis.pipeline();
      pipeline.del(userKey);
      pipeline.del(KEY_PREFIX + hash);
      await pipeline.exec();
    }
  }
}
