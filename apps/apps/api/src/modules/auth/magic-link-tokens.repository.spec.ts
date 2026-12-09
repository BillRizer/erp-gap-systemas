import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MagicLinkTokensRepository } from './magic-link-tokens.repository';

describe('MagicLinkTokensRepository', () => {
  const pipeline = { set: vi.fn(), del: vi.fn(), exec: vi.fn() };
  const redis = {
    pipeline: vi.fn(() => pipeline),
    getdel: vi.fn(),
    get: vi.fn(),
  };
  let repository: MagicLinkTokensRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    redis.pipeline.mockReturnValue(pipeline);
    repository = new MagicLinkTokensRepository(redis as any);
  });

  it('should store token and user keys with TTL', async () => {
    await repository.save({ tokenHash: 'h', userId: 'u1', ttlSeconds: 900 });
    expect(pipeline.set).toHaveBeenCalledWith('magic_link:h', 'u1', 'EX', 900);
    expect(pipeline.set).toHaveBeenCalledWith('magic_link_user:u1', 'h', 'EX', 900);
    expect(pipeline.exec).toHaveBeenCalled();
  });

  it('should consume and return the userId', async () => {
    redis.getdel.mockResolvedValue('u1');
    expect(await repository.findAndConsume('h')).toBe('u1');
    expect(redis.getdel).toHaveBeenCalledWith('magic_link:h');
  });

  it('should return null when token is absent', async () => {
    redis.getdel.mockResolvedValue(null);
    expect(await repository.findAndConsume('h')).toBeNull();
  });

  it('should delete both keys when a user hash exists', async () => {
    redis.get.mockResolvedValue('h');
    await repository.deleteByUserId('u1');
    expect(pipeline.del).toHaveBeenCalledWith('magic_link_user:u1');
    expect(pipeline.del).toHaveBeenCalledWith('magic_link:h');
  });

  it('should do nothing when no hash is stored', async () => {
    redis.get.mockResolvedValue(null);
    await repository.deleteByUserId('u1');
    expect(pipeline.del).not.toHaveBeenCalled();
  });
});
