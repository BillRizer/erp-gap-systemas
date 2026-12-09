import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UsersRepository } from './users.repository';

function makeQueryBuilder(result: unknown) {
  const qb: any = {};
  for (const m of [
    'innerJoin',
    'leftJoin',
    'where',
    'andWhere',
    'orWhere',
    'select',
    'orderBy',
    'setParameter',
    'update',
    'set',
  ]) {
    qb[m] = vi.fn(() => qb);
  }
  qb.getOne = vi.fn().mockResolvedValue(result);
  qb.execute = vi.fn().mockResolvedValue(undefined);
  return qb;
}

describe('UsersRepository', () => {
  const dataSource = { transaction: vi.fn() };
  const repo = {
    findOne: vi.fn(),
    create: vi.fn((v) => v),
    save: vi.fn(),
    update: vi.fn(),
    createQueryBuilder: vi.fn(),
  };
  let repository: UsersRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new UsersRepository(dataSource as any, repo as any);
  });

  it('should find a user by email and map to a record', async () => {
    repo.findOne.mockResolvedValue({
      id: 'u1',
      email: 'a@b.com',
      passwordHash: 'h',
      tenantId: 't1',
    });
    const result = await repository.findByEmail('a@b.com');
    expect(repo.findOne).toHaveBeenCalledWith({ where: { email: 'a@b.com' } });
    expect(result).toEqual({
      id: 'u1',
      email: 'a@b.com',
      passwordHash: 'h',
      tenantId: 't1',
    });
  });

  it('should return null when user not found by id', async () => {
    repo.findOne.mockResolvedValue(null);
    expect(await repository.findById('u1')).toBeNull();
  });

  it('should create and save a user', async () => {
    repo.save.mockResolvedValue({
      id: 'u1',
      email: 'a@b.com',
      passwordHash: 'h',
      tenantId: null,
    });
    const result = await repository.create({ email: 'a@b.com', passwordHash: 'h' });
    expect(repo.create).toHaveBeenCalledWith({ email: 'a@b.com', passwordHash: 'h' });
    expect(result.id).toBe('u1');
  });

  it('should update the password hash', async () => {
    await repository.updatePasswordHash('u1', 'newhash');
    expect(repo.update).toHaveBeenCalledWith('u1', { passwordHash: 'newhash' });
  });

  it('should mark first access via query builder', async () => {
    const qb = makeQueryBuilder(null);
    repo.createQueryBuilder.mockReturnValue(qb);
    await repository.markFirstAccess('u1');
    expect(qb.where).toHaveBeenCalledWith('id = :userId', { userId: 'u1' });
    expect(qb.execute).toHaveBeenCalled();
  });

  it('should create a user with profile and status within a transaction', async () => {
    const userRepo = { create: vi.fn((v) => v), save: vi.fn().mockResolvedValue({ id: 'u1', email: 'a@b.com', passwordHash: 'h', tenantId: null }) };
    const profileRepo = { create: vi.fn((v) => v), save: vi.fn() };
    const statusRepo = { create: vi.fn((v) => v), save: vi.fn() };
    const manager = {
      getRepository: vi.fn((entity) => {
        const name = entity.name ?? '';
        if (name.includes('Profile')) return profileRepo;
        if (name.includes('Status')) return statusRepo;
        return userRepo;
      }),
    };
    dataSource.transaction.mockImplementation(async (cb: any) => cb(manager));

    const result = await repository.createUserWithProfileAndStatus({
      email: 'a@b.com',
      passwordHash: 'h',
      fullName: 'John',
      approvalStatus: 'pending',
    } as any);
    expect(result.id).toBe('u1');
    expect(profileRepo.save).toHaveBeenCalled();
    expect(statusRepo.save).toHaveBeenCalled();
  });
});
