import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ProfilesRepository } from './profiles.repository';

describe('ProfilesRepository', () => {
  const repo = {
    create: vi.fn((v) => v),
    save: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
  };
  let repository: ProfilesRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new ProfilesRepository(repo as any);
  });

  it('should create and map a profile record', async () => {
    repo.save.mockResolvedValue({
      id: 'p1',
      userId: 'u1',
      fullName: 'John',
      phone: null,
      theme: null,
    });
    const result = await repository.create({ userId: 'u1', fullName: 'John' });
    expect(repo.create).toHaveBeenCalledWith({
      userId: 'u1',
      fullName: 'John',
      phone: null,
    });
    expect(result.userId).toBe('u1');
  });

  it('should return null when profile not found', async () => {
    repo.findOne.mockResolvedValue(null);
    expect(await repository.findByUserId('u1')).toBeNull();
  });

  it('should map a found profile', async () => {
    repo.findOne.mockResolvedValue({
      id: 'p1',
      userId: 'u1',
      fullName: 'John',
      phone: '123',
      theme: null,
    });
    const result = await repository.findByUserId('u1');
    expect(result?.fullName).toBe('John');
    expect(repo.findOne).toHaveBeenCalledWith({ where: { userId: 'u1' } });
  });

  it('should update theme', async () => {
    await repository.updateTheme('u1', { mode: 'dark' });
    expect(repo.update).toHaveBeenCalledWith({ userId: 'u1' }, { theme: { mode: 'dark' } });
  });

  it('should update brand and profile images', async () => {
    await repository.updateBrandImage('u1', 'brand.png');
    await repository.updateProfileImage('u1', 'avatar.png');
    expect(repo.update).toHaveBeenCalledWith({ userId: 'u1' }, { brandImage: 'brand.png' });
    expect(repo.update).toHaveBeenCalledWith({ userId: 'u1' }, { profileImage: 'avatar.png' });
  });

  it('should only update provided profile fields', async () => {
    await repository.updateProfile('u1', { fullName: 'Jane', phone: undefined });
    expect(repo.update).toHaveBeenCalledWith({ userId: 'u1' }, { fullName: 'Jane' });
  });

  it('should skip the update when no fields are provided', async () => {
    await repository.updateProfile('u1', {});
    expect(repo.update).not.toHaveBeenCalled();
  });
});
