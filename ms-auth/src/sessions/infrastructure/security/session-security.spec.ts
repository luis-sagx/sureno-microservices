import { createHmac, randomUUID } from 'node:crypto';
import { hashPassword } from '../../../identity/infrastructure/security/scrypt-password-hasher.js';
import { SessionError } from '../../domain/session-error.js';
import { HmacSessionTokenAdapter } from './hmac-session-token.adapter.js';
import { ScryptCredentialVerifier } from './scrypt-credential-verifier.js';

describe('session token signing', () => {
  const secret = 'unit-tests-only-session-secret-at-least-32-characters';

  beforeEach(() => vi.stubEnv('AUTH_SESSION_SECRET', secret));
  afterEach(() => vi.unstubAllEnvs());

  it.each([undefined, 'short'])(
    'requires a signing secret at startup (%j)',
    (value) => {
      vi.stubEnv('AUTH_SESSION_SECRET', value);
      expect(() => new HmacSessionTokenAdapter()).toThrow(
        /at least 32 characters/,
      );
    },
  );

  it('issues unique session identifiers and verifies the signed user and session', async () => {
    const userId = randomUUID();
    const tokens = new HmacSessionTokenAdapter();
    const first = await tokens.issue(userId);
    const second = await tokens.issue(userId);
    expect(first.sessionId).not.toBe(second.sessionId);
    expect(tokens.verify(first.token)).toEqual({
      sid: first.sessionId,
      sub: userId,
    });
    expect(tokens.verify(second.token)).toEqual({
      sid: second.sessionId,
      sub: userId,
    });
  });

  it('rejects invalid formats and signatures from another signer', async () => {
    const verifier = new HmacSessionTokenAdapter();
    vi.stubEnv(
      'AUTH_SESSION_SECRET',
      'different-secret-long-enough-for-the-token-signer',
    );
    const { token } = await new HmacSessionTokenAdapter().issue(randomUUID());
    const [encoded] = token.split('.');
    for (const invalid of ['', token, `${encoded}.a`, `${token}.extra`]) {
      expect(() => verifier.verify(invalid)).toThrow(SessionError);
    }
  });

  it.each([
    '{',
    'null',
    JSON.stringify({ sub: randomUUID() }),
    JSON.stringify({ sid: randomUUID(), sub: 42 }),
    JSON.stringify({ sid: 'invalid', sub: randomUUID() }),
    JSON.stringify({ sid: randomUUID(), sub: 'invalid' }),
  ])('rejects malformed signed claims (%s)', (claims) => {
    const encoded = Buffer.from(claims).toString('base64url');
    const signature = createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');
    expect(() =>
      new HmacSessionTokenAdapter().verify(`${encoded}.${signature}`),
    ).toThrow(SessionError);
  });
});

describe('stored scrypt credentials', () => {
  const verifier = new ScryptCredentialVerifier();

  it('salts each hash and only accepts the original password', async () => {
    const password = 'Shared input, independent salts';
    const [first, second] = await Promise.all([
      hashPassword(password),
      hashPassword(password),
    ]);
    expect(first).toMatch(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
    expect(first).not.toBe(second);
    await expect(verifier.verify(password, second)).resolves.toBe(true);
    await expect(verifier.verify('different password', second)).resolves.toBe(
      false,
    );
  });

  it.each([
    'other$ignored',
    'scrypt',
    'scrypt$invalid',
    `scrypt$${'a'.repeat(32)}$short`,
  ])('rejects an invalid hash format (%s)', async (hash) => {
    await expect(verifier.verify('password', hash)).resolves.toBe(false);
  });
});
