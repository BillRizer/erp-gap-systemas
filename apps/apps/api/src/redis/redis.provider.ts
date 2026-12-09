import Redis from 'ioredis';
import type { Configuration } from '../config';

export const REDIS_CLIENT = 'REDIS_CLIENT';

export function createRedisClient(config: Pick<Configuration, 'redis'>): Redis {
  const { host, port, password } = config.redis;
  return new Redis({
    host,
    port,
    ...(password ? { password } : {}),
  });
}
