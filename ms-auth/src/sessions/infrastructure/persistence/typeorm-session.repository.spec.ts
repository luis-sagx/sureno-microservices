import type { DataSource } from 'typeorm';
import { TypeOrmSessionRepository } from './typeorm-session.repository.js';

describe('TypeOrmSessionRepository', () => {
  const query = vi.fn();
  const repository = new TypeOrmSessionRepository({
    query,
  } as unknown as DataSource);
  const user = {
    id: 'user',
    username: 'ana',
    password_hash: 'stored-hash',
    estado: 'ACTIVE',
    estado_verificacion: 'APPROVED',
    estado_solicitud: null,
  };

  beforeEach(() => query.mockReset());

  it('maps stored credentials and returns null for an unknown username', async () => {
    query.mockResolvedValueOnce([user]).mockResolvedValueOnce([]);
    await expect(repository.findCredentials('ana')).resolves.toEqual({
      userId: 'user',
      username: 'ana',
      passwordHash: 'stored-hash',
      state: 'ACTIVE',
      verificationState: 'APPROVED',
      businessRequestState: null,
    });
    await expect(repository.findCredentials('missing')).resolves.toBeNull();
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining('WHERE u.username = $1'),
      ['missing'],
    );
  });

  it('reads assigned roles and defaults to an empty list', async () => {
    query
      .mockResolvedValueOnce([{ roles: ['CUSTOMER'] }])
      .mockResolvedValueOnce([]);
    await expect(repository.findRoles('user')).resolves.toEqual(['CUSTOMER']);
    await expect(repository.findRoles('unknown')).resolves.toEqual([]);
  });

  it('looks up an unexpired session for the signed user and maps the principal', async () => {
    query
      .mockResolvedValueOnce([
        { ...user, id: 'session', user_id: 'user', roles: ['ADMIN'] },
      ])
      .mockResolvedValueOnce([{ ...user, id: 'session', user_id: 'user' }])
      .mockResolvedValueOnce([]);

    await expect(
      repository.findActiveSession('session', 'user'),
    ).resolves.toEqual({
      sessionId: 'session',
      userId: 'user',
      username: 'ana',
      state: 'ACTIVE',
      verificationState: 'APPROVED',
      businessRequestState: null,
      roles: ['ADMIN'],
    });
    await expect(
      repository.findActiveSession('session', 'user'),
    ).resolves.toMatchObject({ roles: [] });
    await expect(
      repository.findActiveSession('session', 'another-user'),
    ).resolves.toBeNull();
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining(
        's.revocada_en IS NULL AND s.expira_en > CURRENT_TIMESTAMP',
      ),
      ['session', 'another-user'],
    );
  });

  it('writes the owner and timeout when opening, renewing and revoking a session', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'session' }])
      .mockResolvedValue([]);
    await repository.createSession({
      sessionId: 'session',
      userId: 'user',
      idleTimeoutMinutes: 30,
    });
    await expect(repository.refreshSession('session', 15)).resolves.toBe(true);
    await expect(repository.refreshSession('expired', 15)).resolves.toBe(false);
    await repository.revokeSession('session', 'user');

    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('INSERT INTO auth_session'),
      ['session', 'user', 30],
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('RETURNING id'),
      ['session', 15],
    );
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining('user_id = $2 AND revocada_en IS NULL'),
      ['session', 'user'],
    );
  });
});
