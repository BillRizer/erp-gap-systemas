import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PasswordResetTokensRepository } from './password-reset-tokens.repository';

describe('PasswordResetTokensRepository', () => {
  const pipeline = { set: vi.fn(), del: vi.fn(), exec: vi.fn() };
  const redis = {
    pipeline: vi.fn(() => pipeline),
    getdel: vi.fn(),
    get: vi.fn(),
  };
  let repository: PasswordResetTokensRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    redis.pipeline.mockReturnValue(pipeline);
    repository = new PasswordResetTokensRepository(redis as any);
  });

  it('should store token and user keys with TTL', async () => {
    await repository.save({ tokenHash: 'h', userId: 'u1', ttlSeconds: 3600 });
    expect(pipeline.set).toHaveBeenCalledWith('reset_token:h', 'u1', 'EX', 3600);
    expect(pipeline.set).toHaveBeenCalledWith('reset_token_user:u1', 'h', 'EX', 3600);
    expect(pipeline.exec).toHaveBeenCalled();
  });

  it('should consume and return the userId', async () => {
    redis.getdel.mockResolvedValue('u1');
    expect(await repository.findAndConsume('h')).toBe('u1');
    expect(redis.getdel).toHaveBeenCalledWith('reset_token:h');
  });

  it('should return null when token is absent', async () => {
    redis.getdel.mockResolvedValue(null);
    expect(await repository.findAndConsume('h')).toBeNull();
  });

  it('should delete both keys when a user hash exists', async () => {
    redis.get.mockResolvedValue('h');
    await repository.deleteByUserId('u1');
    expect(pipeline.del).toHaveBeenCalledWith('reset_token_user:u1');
    expect(pipeline.del).toHaveBeenCalledWith('reset_token:h');
  });

  it('should do nothing when no hash is stored', async () => {
    redis.get.mockResolvedValue(null);
    await repository.deleteByUserId('u1');
    expect(pipeline.del).not.toHaveBeenCalled();
  });
});
