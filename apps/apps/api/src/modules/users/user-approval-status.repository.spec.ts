import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApprovalStatus } from '@repo/domain';
import { UserApprovalStatusRepository } from './user-approval-status.repository';

describe('UserApprovalStatusRepository', () => {
  const repo = {
    findOne: vi.fn(),
    create: vi.fn((v) => v),
    save: vi.fn(),
    update: vi.fn(),
  };
  let repository: UserApprovalStatusRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new UserApprovalStatusRepository(repo as any);
  });

  it('should return null when no status row exists', async () => {
    repo.findOne.mockResolvedValue(null);
    expect(await repository.getByUserId('u1')).toBeNull();
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      withDeleted: true,
    });
  });

  it('should flag soft-deleted rows', async () => {
    repo.findOne.mockResolvedValue({
      status: ApprovalStatus.Approved,
      deletedAt: new Date(),
    });
    const result = await repository.getByUserId('u1');
    expect(result).toEqual({ status: ApprovalStatus.Approved, isSoftDeleted: true });
  });

  it('should return the status for active rows', async () => {
    repo.findOne.mockResolvedValue({
      status: ApprovalStatus.Approved,
      deletedAt: null,
    });
    expect(await repository.getByUserId('u1')).toEqual({
      status: ApprovalStatus.Approved,
    });
  });

  it('should create a status row', async () => {
    await repository.create('u1', ApprovalStatus.Pending);
    expect(repo.create).toHaveBeenCalledWith({
      userId: 'u1',
      status: ApprovalStatus.Pending,
    });
    expect(repo.save).toHaveBeenCalled();
  });

  it('should update the status with reviewer metadata', async () => {
    await repository.updateStatus('u1', ApprovalStatus.Approved, {
      reviewedBy: 'admin',
    });
    expect(repo.update).toHaveBeenCalledWith(
      { userId: 'u1' },
      expect.objectContaining({
        status: ApprovalStatus.Approved,
        reviewedBy: 'admin',
        rejectionReason: null,
      }),
    );
  });

  it('should update soft-delete timestamp', async () => {
    const at = new Date();
    await repository.updateSoftDelete('u1', at);
    expect(repo.update).toHaveBeenCalledWith({ userId: 'u1' }, { deletedAt: at });
  });
});
