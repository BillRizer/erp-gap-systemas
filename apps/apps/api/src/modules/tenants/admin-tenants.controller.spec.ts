import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  AdminTenantsController,
  AdminFeaturesController,
} from './admin-tenants.controller';

describe('AdminTenantsController', () => {
  const service = {
    listTenants: vi.fn(),
    createTenant: vi.fn(),
    updateTenant: vi.fn(),
    getTenantFeatures: vi.fn(),
    setTenantFeatures: vi.fn(),
    listFeatures: vi.fn(),
  };
  let controller: AdminTenantsController;
  const query = { page: 1, size: 20 } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new AdminTenantsController(service as any);
  });

  it('should delegate list', () => {
    controller.list(query);
    expect(service.listTenants).toHaveBeenCalledWith(query);
  });

  it('should delegate create', () => {
    const dto = { slug: 'a', name: 'A' } as any;
    controller.create(dto);
    expect(service.createTenant).toHaveBeenCalledWith(dto);
  });

  it('should delegate update with id', () => {
    const dto = { name: 'X' } as any;
    controller.update('id1', dto);
    expect(service.updateTenant).toHaveBeenCalledWith('id1', dto);
  });

  it('should delegate getFeatures', () => {
    controller.getFeatures('id1', query);
    expect(service.getTenantFeatures).toHaveBeenCalledWith('id1', query);
  });

  it('should delegate setFeatures with feature ids', () => {
    controller.setFeatures('id1', { featureIds: ['f1'] } as any);
    expect(service.setTenantFeatures).toHaveBeenCalledWith('id1', ['f1']);
  });
});

describe('AdminFeaturesController', () => {
  const service = { listFeatures: vi.fn() };
  let controller: AdminFeaturesController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new AdminFeaturesController(service as any);
  });

  it('should delegate list', () => {
    const query = { page: 1, size: 20 } as any;
    controller.list(query);
    expect(service.listFeatures).toHaveBeenCalledWith(query);
  });
});
