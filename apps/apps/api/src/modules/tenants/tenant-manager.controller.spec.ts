import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TenantManagerController } from './tenant-manager.controller';

describe('TenantManagerController', () => {
  const service = {
    listTenantUsers: vi.fn(),
    createTenantUser: vi.fn(),
    updateTenantUser: vi.fn(),
    setUserGroups: vi.fn(),
    listTenantGroups: vi.fn(),
    createTenantGroup: vi.fn(),
    updateTenantGroup: vi.fn(),
    setGroupFeatures: vi.fn(),
    getAvailableTenantFeatures: vi.fn(),
  };
  let controller: TenantManagerController;
  const req = { tenantScopeId: 't1' } as any;
  const query = { page: 1, size: 20 } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new TenantManagerController(service as any);
  });

  it('should list users scoped to the tenant', () => {
    controller.listUsers(req, query);
    expect(service.listTenantUsers).toHaveBeenCalledWith('t1', query);
  });

  it('should create a user scoped to the tenant', () => {
    const dto = { email: 'a@b.com', password: 'p', fullName: 'A' } as any;
    controller.createUser(req, dto);
    expect(service.createTenantUser).toHaveBeenCalledWith('t1', dto);
  });

  it('should update a user scoped to the tenant', () => {
    const dto = { fullName: 'X' } as any;
    controller.updateUser(req, 'u1', dto);
    expect(service.updateTenantUser).toHaveBeenCalledWith('t1', 'u1', dto);
  });

  it('should set user groups using the dto group ids', () => {
    controller.setUserGroups(req, 'u1', { groupIds: ['g1'] } as any);
    expect(service.setUserGroups).toHaveBeenCalledWith('t1', 'u1', ['g1']);
  });

  it('should set group features using the dto feature ids', () => {
    controller.setGroupFeatures(req, 'g1', { featureIds: ['f1'] } as any);
    expect(service.setGroupFeatures).toHaveBeenCalledWith('t1', 'g1', ['f1']);
  });

  it('should list available features scoped to the tenant', () => {
    controller.listFeatures(req, query);
    expect(service.getAvailableTenantFeatures).toHaveBeenCalledWith('t1', query);
  });
});
