export const AUTHZ_REDIS_KEY = (userId: string) =>
  `authz:user:${userId}:effective-permissions`;

export const AUTHZ_PUBSUB_CHANNEL = 'authz:invalidate';

/** L1 in-process TTL */
export const AUTHZ_L1_TTL_MS = 30_000;

/** L2 Redis TTL */
export const AUTHZ_L2_TTL_SEC = 300;

/** Bump when effective-permissions shape or resolution rules change (cache bust). */
export const AUTHZ_PAYLOAD_VERSION = 2;
