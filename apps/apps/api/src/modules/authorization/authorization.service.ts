import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import type { UserEffectivePermissions } from '@repo/domain';
import { REDIS_CLIENT } from '../../redis/redis.provider';
import { AuthorizationRepository } from './authorization.repository';
import {
  AUTHZ_L1_TTL_MS,
  AUTHZ_L2_TTL_SEC,
  AUTHZ_PAYLOAD_VERSION,
  AUTHZ_PUBSUB_CHANNEL,
  AUTHZ_REDIS_KEY,
} from './authorization.constants';

interface L1Entry {
  value: UserEffectivePermissions;
  expiresAt: number;
}

interface InvalidateMessage {
  userIds?: string[];
}

@Injectable()
export class AuthorizationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuthorizationService.name);
  private readonly l1 = new Map<string, L1Entry>();
  private subscriber: Redis | null = null;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly authzRepo: AuthorizationRepository,
  ) {}

  onModuleInit(): void {
    try {
      this.subscriber = this.redis.duplicate();
      void this.subscriber.subscribe(AUTHZ_PUBSUB_CHANNEL, (err) => {
        if (err) {
          this.logger.warn(`authz pub/sub subscribe failed: ${err.message}`);
        }
      });
      this.subscriber.on('message', (_channel, message) => {
        try {
          const parsed = JSON.parse(message) as InvalidateMessage;
          if (parsed.userIds?.length) {
            for (const id of parsed.userIds) {
              this.invalidateLocal(id);
            }
          }
        } catch {
          this.logger.warn('invalid authz invalidate message');
        }
      });
    } catch (e) {
      this.logger.warn(`authz pub/sub not available: ${e instanceof Error ? e.message : e}`);
    }
  }

  onModuleDestroy(): void {
    if (this.subscriber) {
      void this.subscriber.quit();
      this.subscriber = null;
    }
  }

  private invalidateLocal(userId: string): void {
    this.l1.delete(userId);
  }

  async getEffectivePermissions(userId: string): Promise<UserEffectivePermissions> {
    const now = Date.now();
    const l1 = this.l1.get(userId);
    if (l1 && l1.expiresAt > now) {
      return l1.value;
    }

    const key = AUTHZ_REDIS_KEY(userId);
    try {
      const raw = await this.redis.get(key);
      if (raw) {
        const parsed = JSON.parse(raw) as UserEffectivePermissions;
        if (parsed.version === AUTHZ_PAYLOAD_VERSION) {
          this.l1.set(userId, {
            value: parsed,
            expiresAt: now + AUTHZ_L1_TTL_MS,
          });
          return parsed;
        }
      }
    } catch (e) {
      this.logger.warn(`authz redis get failed: ${e instanceof Error ? e.message : e}`);
    }

    const computed = await this.authzRepo.computeEffectivePermissionsFromDb(userId);
    const payload: UserEffectivePermissions = {
      ...computed,
      version: AUTHZ_PAYLOAD_VERSION,
    };

    try {
      await this.redis.set(
        key,
        JSON.stringify(payload),
        'EX',
        AUTHZ_L2_TTL_SEC,
      );
    } catch (e) {
      this.logger.warn(`authz redis set failed: ${e instanceof Error ? e.message : e}`);
    }

    this.l1.set(userId, {
      value: payload,
      expiresAt: now + AUTHZ_L1_TTL_MS,
    });

    return payload;
  }

  async invalidateForUser(userId: string): Promise<void> {
    this.invalidateLocal(userId);
    const key = AUTHZ_REDIS_KEY(userId);
    try {
      await this.redis.del(key);
      await this.redis.publish(
        AUTHZ_PUBSUB_CHANNEL,
        JSON.stringify({ userIds: [userId] } satisfies InvalidateMessage),
      );
    } catch (e) {
      this.logger.warn(`authz invalidate failed: ${e instanceof Error ? e.message : e}`);
    }
  }

  async invalidateForUsers(userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    const unique = [...new Set(userIds)];
    for (const id of unique) {
      this.invalidateLocal(id);
    }
    try {
      const pipeline = this.redis.pipeline();
      for (const id of unique) {
        pipeline.del(AUTHZ_REDIS_KEY(id));
      }
      await pipeline.exec();
      await this.redis.publish(
        AUTHZ_PUBSUB_CHANNEL,
        JSON.stringify({ userIds: unique } satisfies InvalidateMessage),
      );
    } catch (e) {
      this.logger.warn(`authz bulk invalidate failed: ${e instanceof Error ? e.message : e}`);
    }
  }

  async invalidateForGroup(groupId: string): Promise<void> {
    const userIds = await this.authzRepo.findUserIdsByGroupId(groupId);
    await this.invalidateForUsers(userIds);
  }

  /**
   * PDP-style check: permission must be in effective set.
   * Optional ABAC context reserved for later (owner/assigned/status).
   */
  async can(
    userId: string,
    permission: string,
    _context?: Record<string, unknown>,
  ): Promise<boolean> {
    const eff = await this.getEffectivePermissions(userId);
    return eff.permissions.includes(permission);
  }
}
