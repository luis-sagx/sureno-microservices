import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { SessionError } from '../../domain/session-error.js';
import { HmacSessionTokenAdapter } from './hmac-session-token.adapter.js';

const original = process.env.AUTH_SESSION_SECRET;
const secret = 'unit-test-session-secret-long-enough-32';

afterEach(() => {
  if (original === undefined) delete process.env.AUTH_SESSION_SECRET;
  else process.env.AUTH_SESSION_SECRET = original;
});

function signed(payload: unknown) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

describe('HmacSessionTokenAdapter', () => {
  it('requires a sufficiently long secret and issues/verifies signed sessions', async () => {
    process.env.AUTH_SESSION_SECRET = 'short';
    expect(() => new HmacSessionTokenAdapter()).toThrow(/32 characters/);
    process.env.AUTH_SESSION_SECRET = secret;
    const adapter = new HmacSessionTokenAdapter();
    const issued = await adapter.issue('d86f207f-7a60-4c41-95ac-b3eea68f4a82');
    expect(adapter.verify(issued.token)).toEqual({ sid: issued.sessionId, sub: 'd86f207f-7a60-4c41-95ac-b3eea68f4a82' });
  });

  it.each(['', '.sig', 'payload.', 'a.b.c', 'eyJzaWQiOiJ4Iiwic3ViIjoieCJ9.invalid'])(
    'rejects malformed or unsigned token %s', (token) => {
      process.env.AUTH_SESSION_SECRET = secret;
      expect(() => new HmacSessionTokenAdapter().verify(token)).toThrow(SessionError);
    },
  );

  it('rejects correctly signed malformed JSON and invalid session identifiers', () => {
    process.env.AUTH_SESSION_SECRET = secret;
    const adapter = new HmacSessionTokenAdapter();
    const badJson = Buffer.from('{').toString('base64url');
    const badJsonToken = `${badJson}.${createHmac('sha256', secret).update(badJson).digest('base64url')}`;
    expect(() => adapter.verify(badJsonToken)).toThrow(SessionError);
    expect(() => adapter.verify(signed({ sid: 'bad', sub: 'bad' }))).toThrow(SessionError);
  });
});
