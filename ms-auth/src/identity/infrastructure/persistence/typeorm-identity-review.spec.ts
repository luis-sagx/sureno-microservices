import type { DataSource } from 'typeorm';
import { BusinessAccount } from '../../entities/business-account.entity.js';
import { Role } from '../../entities/role/role.entity.js';
import { TypeOrmIdentityRepository } from './typeorm-identity.repository.js';

describe('TypeOrmIdentityRepository review queue', () => {
  const query = vi.fn();
  const existsBy = vi.fn();
  const manager = { findOneBy: vi.fn(), save: vi.fn(), query: vi.fn() };
  const repository = new TypeOrmIdentityRepository({
    query,
    getRepository: () => ({ existsBy }),
    transaction: <T>(operation: (db: typeof manager) => Promise<T>) =>
      operation(manager),
  } as unknown as DataSource);
  const review = {
    accountId: 'account',
    reviewerUserId: 'admin',
    reason: 'Documentación incompleta',
  };

  beforeEach(() => vi.resetAllMocks());

  it('returns the pending person and business queues separately', async () => {
    const people = [{ person_id: 'person' }];
    const businessAccounts = [{ business_account_id: 'account' }];
    query.mockResolvedValueOnce(people).mockResolvedValueOnce(businessAccounts);
    await expect(repository.listPendingReviews()).resolves.toEqual({
      people,
      business_accounts: businessAccounts,
    });
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("p.estado_verificacion = 'PENDING'"),
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("b.estado_solicitud = 'PENDING'"),
    );
  });

  it('returns a successful decision for both result formats from TypeORM', async () => {
    const person = { person_id: 'person', estado_verificacion: 'APPROVED' };
    query.mockResolvedValueOnce([[person], 1]).mockResolvedValueOnce([person]);
    await expect(
      repository.reviewPersonVerification('person', 'APPROVED'),
    ).resolves.toEqual({ status: 'updated', person });
    await expect(
      repository.reviewPersonVerification('person', 'APPROVED'),
    ).resolves.toEqual({ status: 'updated', person });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("estado_verificacion = 'PENDING'"),
      ['person', 'APPROVED'],
    );
    expect(existsBy).not.toHaveBeenCalled();
  });

  it('distinguishes an absent person from a completed review after a no-op update', async () => {
    query.mockResolvedValue([[], 0]);
    existsBy.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(
      repository.reviewPersonVerification('missing', 'REJECTED'),
    ).resolves.toEqual({ status: 'not_found' });
    await expect(
      repository.reviewPersonVerification('reviewed', 'REJECTED'),
    ).resolves.toEqual({ status: 'already_reviewed' });
  });

  it('records an approval and assigns the commercial role to the account owner', async () => {
    const account = {
      id: 'account',
      user_id: 'owner',
      estado_solicitud: 'PENDING',
    };
    manager.findOneBy
      .mockResolvedValueOnce(account)
      .mockResolvedValueOnce({ id: 'business-role' });
    await expect(
      repository.reviewBusinessAccount({ ...review, decision: 'APPROVED' }),
    ).resolves.toEqual({
      business_account_id: 'account',
      estado_solicitud: 'APPROVED',
      revisado_por_user_id: 'admin',
      revisado_en: expect.any(Date),
      motivo_rechazo: null,
    });
    expect(manager.save).toHaveBeenCalledWith(BusinessAccount, account);
    expect(manager.findOneBy).toHaveBeenLastCalledWith(Role, {
      codigo: 'CUSTOMER_B2B',
    });
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO user_role'),
      ['owner', 'business-role'],
    );
  });

  it('records the rejection reason without assigning a commercial role', async () => {
    manager.findOneBy.mockResolvedValueOnce({
      id: 'account',
      estado_solicitud: 'PENDING',
    });
    await expect(
      repository.reviewBusinessAccount({ ...review, decision: 'REJECTED' }),
    ).resolves.toMatchObject({
      estado_solicitud: 'REJECTED',
      motivo_rechazo: review.reason,
    });
    expect(manager.query).not.toHaveBeenCalled();
  });

  it.each([
    [null, 'not_found'],
    [{ estado_solicitud: 'APPROVED' }, 'conflict'],
  ])(
    'rejects missing or already reviewed business accounts',
    async (account, code) => {
      manager.findOneBy.mockResolvedValueOnce(account);
      await expect(
        repository.reviewBusinessAccount({ ...review, decision: 'APPROVED' }),
      ).rejects.toMatchObject({ code });
      expect(manager.save).not.toHaveBeenCalled();
    },
  );

  it('rejects approval if the commercial role is missing', async () => {
    manager.findOneBy
      .mockResolvedValueOnce({ estado_solicitud: 'PENDING' })
      .mockResolvedValueOnce(null);
    await expect(
      repository.reviewBusinessAccount({ ...review, decision: 'APPROVED' }),
    ).rejects.toMatchObject({ code: 'internal' });
    expect(manager.query).not.toHaveBeenCalled();
  });
});
