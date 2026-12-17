import { BadRequestException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import type { AuthenticatedRequest } from '../sessions/session-auth.guard.js';
import { AdminReviewController } from './admin-review.controller.js';
import { IdentityError } from './domain/identity-error.js';
import { IdentityValidationExceptionFilter } from './identity-validation-exception.filter.js';
import type { IdentityService } from './identity.service.js';

describe('identity review HTTP boundary', () => {
  const listPendingReviews = vi.fn();
  const reviewPersonVerification = vi.fn();
  const reviewBusinessAccount = vi.fn();
  const controller = new AdminReviewController({
    listPendingReviews,
    reviewPersonVerification,
    reviewBusinessAccount,
  } as unknown as IdentityService);
  const reviewer = { user: { userId: 'admin' } } as AuthenticatedRequest;

  beforeEach(() => vi.resetAllMocks());

  it('returns the review queue and forwards supported decisions with the reviewer from the session', async () => {
    const pending = { people: [], business_accounts: [] };
    listPendingReviews.mockResolvedValueOnce(pending);
    await expect(controller.listPendingReviews()).resolves.toEqual(pending);
    await controller.reviewPerson('person', { decision: 'APPROVED' });
    await controller.reviewBusinessAccount(
      'account',
      { decision: 'REJECTED', reason: 'Incomplete' },
      reviewer,
    );
    expect(reviewPersonVerification).toHaveBeenCalledWith('person', 'APPROVED');
    expect(reviewBusinessAccount).toHaveBeenCalledWith(
      'account',
      'REJECTED',
      'Incomplete',
      'admin',
    );
  });

  it('rejects unsupported decisions, non-text reasons and reviews without a reviewer', () => {
    expect(() =>
      controller.reviewPerson('person', { decision: 'PENDING' }),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.reviewBusinessAccount(
        'account',
        { decision: 'REJECTED', reason: 42 },
        reviewer,
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.reviewBusinessAccount(
        'account',
        { decision: 'APPROVED' },
        {} as AuthenticatedRequest,
      ),
    ).toThrow(BadRequestException);
    expect(reviewPersonVerification).not.toHaveBeenCalled();
    expect(reviewBusinessAccount).not.toHaveBeenCalled();
  });

  it.each([
    ['bad_request', 400, 'Bad Request'],
    ['conflict', 409, 'Conflict'],
    ['not_found', 404, 'Not Found'],
    ['internal', 500, 'Internal Server Error'],
  ] as const)('maps %s errors to HTTP %s', (code, status, label) => {
    const json = vi.fn();
    const response = { status: vi.fn().mockReturnValue({ json }) };
    const host = {
      switchToHttp: () => ({ getResponse: () => response }),
    } as unknown as ArgumentsHost;
    new IdentityValidationExceptionFilter().catch(
      new IdentityError(code, 'review failed'),
      host,
    );
    expect(response.status).toHaveBeenCalledWith(status);
    expect(json).toHaveBeenCalledWith({
      statusCode: status,
      message: 'review failed',
      error: label,
    });
  });
});
