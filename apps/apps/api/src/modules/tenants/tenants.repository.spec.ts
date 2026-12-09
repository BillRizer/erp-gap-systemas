import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TenantsRepository } from './tenants.repository';

describe('TenantsRepository', () => {
  const tenantRepo: any = {
    find: vi.fn(),
    findOne: vi.fn(),
    findOneOrFail: vi.fn(),
    create: vi.fn((v) => v),
    save: vi.fn(),
    update: vi.fn(),
    manager: { query: vi.fn(), transaction: vi.fn() },
  };
  const featureRepo: any = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((v) => v),
    save: vi.fn(),
    count: vi.fn(),
    manager: { query: vi.fn(), transaction: vi.fn() },
  };
  const groupRepo: any = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((v) => v),
    save: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
    manager: { query: vi.fn(), transaction: vi.fn() },
  };
  const userRepo: any = {
    findOne: vi.fn(),
    manager: { query: vi.fn(), transaction: vi.fn() },
  };
  let repository: TenantsRepository;

  const now = new Date('2024-01-01T00:00:00.000Z');

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new TenantsRepository(tenantRepo, featureRepo, groupRepo, userRepo);
  });

  it('should list tenants ordered by slug and map records', async () => {
    tenantRepo.find.mockResolvedValue([
      { id: '1', slug: 'a', name: 'A', createdAt: now, updatedAt: now },
    ]);
    const result = await repository.listTenants();
    expect(tenantRepo.find).toHaveBeenCalledWith({ order: { slug: 'ASC' } });
    expect(result[0]).toEqual({
      id: '1',
      slug: 'a',
      name: 'A',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
  });

  it('should return null when tenant not found by slug', async () => {
    tenantRepo.findOne.mockResolvedValue(null);
    expect(await repository.findTenantBySlug('a')).toBeNull();
    expect(tenantRepo.findOne).toHaveBeenCalledWith({ where: { slug: 'a' } });
  });

  it('should create a tenant', async () => {
    tenantRepo.save.mockResolvedValue({
      id: '1',
      slug: 'a',
      name: 'A',
      createdAt: now,
      updatedAt: now,
    });
    const result = await repository.createTenant({ slug: 'a', name: 'A' });
    expect(tenantRepo.create).toHaveBeenCalledWith({ slug: 'a', name: 'A' });
    expect(result.id).toBe('1');
  });

  it('should throw INVALID_FEATURE_IDS when feature count mismatches', async () => {
    featureRepo.count.mockResolvedValue(1);
    await expect(
      repository.setTenantFeatures('t1', ['f1', 'f2']),
    ).rejects.toThrow('INVALID_FEATURE_IDS');
  });

  it('should rewrite tenant features within a transaction', async () => {
    featureRepo.count.mockResolvedValue(1);
    const em = { query: vi.fn() };
    tenantRepo.manager.transaction.mockImplementation(async (cb: any) => cb(em));
    await repository.setTenantFeatures('t1', ['f1']);
    expect(em.query).toHaveBeenCalledWith(
      `DELETE FROM tenant_features WHERE tenant_id = $1`,
      ['t1'],
    );
    expect(em.query).toHaveBeenCalledWith(
      `INSERT INTO tenant_features (tenant_id, feature_id) VALUES ($1, $2)`,
      ['t1', 'f1'],
    );
  });

  it('should throw GROUP_NOT_FOUND when updating a missing group', async () => {
    groupRepo.findOne.mockResolvedValue(null);
    await expect(
      repository.updateTenantGroup('t1', 'g1', { name: 'X' }),
    ).rejects.toThrow('GROUP_NOT_FOUND');
  });

  it('should throw USER_NOT_FOUND when updating a user outside the tenant', async () => {
    userRepo.findOne.mockResolvedValue(null);
    await expect(
      repository.updateTenantUser('t1', 'u1', { fullName: 'X' }),
    ).rejects.toThrow('USER_NOT_FOUND');
  });

  it('should resolve the user tenant id', async () => {
    userRepo.findOne.mockResolvedValue({ tenantId: 't1' });
    expect(await repository.getUserTenantId('u1')).toBe('t1');
  });
});
