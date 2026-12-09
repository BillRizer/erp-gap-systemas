import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MoreThan } from 'typeorm';
import { RefreshTokensRepository } from './refresh-tokens.repository';

describe('RefreshTokensRepository', () => {
  const repo = {
    save: vi.fn(),
    create: vi.fn((v) => v),
    findOne: vi.fn(),
    update: vi.fn(),
  };
  let repository: RefreshTokensRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new RefreshTokensRepository(repo as any);
  });

  it('should create and save the token', async () => {
    const expiresAt = new Date();
    await repository.saveToken({ userId: 'u1', tokenHash: 'h', expiresAt });
    expect(repo.create).toHaveBeenCalledWith({
      userId: 'u1',
      tokenHash: 'h',
      expiresAt,
    });
    expect(repo.save).toHaveBeenCalled();
  });

  it('should return null when no valid token found', async () => {
    repo.findOne.mockResolvedValue(null);
    expect(await repository.findValidToken('h')).toBeNull();
    const where = repo.findOne.mock.calls[0][0].where;
    expect(where.tokenHash).toBe('h');
    expect(where.revoked).toBe(false);
    expect(where.expiresAt).toBeInstanceOf(MoreThan(new Date()).constructor);
  });

  it('should map a valid token row', async () => {
    repo.findOne.mockResolvedValue({ id: 'tok1', userId: 'u1' });
    expect(await repository.findValidToken('h')).toEqual({ userId: 'u1', id: 'tok1' });
  });

  it('should revoke a single token by id', async () => {
    await repository.revokeToken('tok1');
    expect(repo.update).toHaveBeenCalledWith('tok1', { revoked: true });
  });

  it('should revoke all tokens for a user', async () => {
    await repository.revokeAllForUser('u1');
    expect(repo.update).toHaveBeenCalledWith({ userId: 'u1' }, { revoked: true });
  });
});
