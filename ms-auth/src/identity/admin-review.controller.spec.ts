import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AdminReviewController } from './admin-review.controller.js';

describe('AdminReviewController', () => {
  it('lists reviews and forwards valid verification decisions', async () => {
    const identity = {
      listPendingReviews: vi.fn().mockResolvedValue({ people: [], business_accounts: [] }),
      reviewPersonVerification: vi.fn().mockResolvedValue({ updated: true }),
      reviewBusinessAccount: vi.fn().mockResolvedValue({ updated: true }),
    };
    const controller = new AdminReviewController(identity as never);
    await expect(controller.listPendingReviews()).resolves.toEqual({ people: [], business_accounts: [] });
    await expect(controller.reviewPerson('person-1', { decision: 'APPROVED' })).resolves.toEqual({ updated: true });
    expect(identity.reviewPersonVerification).toHaveBeenCalledWith('person-1', 'APPROVED');
    await expect(controller.reviewBusinessAccount('business-1', { decision: 'REJECTED', reason: 'Incomplete' }, {
      user: { userId: 'admin-1' },
    } as never)).resolves.toEqual({ updated: true });
    expect(identity.reviewBusinessAccount).toHaveBeenCalledWith('business-1', 'REJECTED', 'Incomplete', 'admin-1');
  });

  it('rejects invalid decisions, non-text reasons and a missing reviewer', () => {
    const controller = new AdminReviewController({} as never);
    expect(() => controller.reviewPerson('person-1', { decision: 'PENDING' })).toThrow(BadRequestException);
    expect(() => controller.reviewBusinessAccount('business-1', { decision: 'APPROVED', reason: 1 }, {
      user: { userId: 'admin-1' },
    } as never)).toThrow(BadRequestException);
    expect(() => controller.reviewBusinessAccount('business-1', { decision: 'APPROVED' }, { user: {} } as never))
      .toThrow(BadRequestException);
  });
});
