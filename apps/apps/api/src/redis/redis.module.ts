import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { Configuration } from '../config';
import { REDIS_CLIENT, createRedisClient } from './redis.provider';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Configuration>) => {
        const cfg = config.get('redis', { infer: true });
        if (!cfg) throw new Error('Redis config not found');
        return createRedisClient({ redis: cfg });
      },
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
