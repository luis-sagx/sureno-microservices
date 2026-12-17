import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SessionError } from './domain/session-error.js';
import { RolesGuard, SessionAuthGuard, extractSessionToken } from './session-auth.guard.js';

function context(request: Record<string, unknown>, response = { setHeader: vi.fn() }) {
  return {
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
    getHandler: () => 'handler', getClass: () => 'controller',
    response,
  } as never;
}

describe('session authentication and roles guards', () => {
  it('extracts a bearer token before cookies and decodes the session cookie', () => {
    expect(extractSessionToken({ headers: { authorization: 'Bearer token-x', cookie: 'sureno_session=other' } } as never)).toBe('token-x');
    expect(extractSessionToken({ headers: { cookie: 'other=x; sureno_session=token%20x' } } as never)).toBe('token x');
    expect(extractSessionToken({ headers: { authorization: 'Bearer   ' } } as never)).toBeUndefined();
    expect(extractSessionToken({ headers: { cookie: 'other=x' } } as never)).toBeUndefined();
    expect(() => extractSessionToken({ headers: { cookie: 'sureno_session=%E0%A4%A' } } as never)).toThrow(UnauthorizedException);
  });

  it('authenticates, sets the refreshed cookie and maps session errors to unauthorized', async () => {
    const principal = { userId: 'u1', username: 'ana', roles: ['CUSTOMER'], estado_verificacion: 'PENDING', estado_solicitud: null };
    const authenticate = vi.fn().mockResolvedValue({ principal, idleTimeoutMinutes: 30, id: 's1' });
    const response = { setHeader: vi.fn() };
    const request = { headers: { cookie: 'sureno_session=abc' } };
    await expect(new SessionAuthGuard({ authenticate } as never).canActivate(context(request, response))).resolves.toBe(true);
    expect(request).toMatchObject({ user: principal });
    expect(response.setHeader).toHaveBeenCalledWith('Set-Cookie', expect.stringContaining('sureno_session=abc'));
    const expired = new SessionAuthGuard({ authenticate: vi.fn().mockRejectedValue(new SessionError('expired')) } as never);
    await expect(expired.canActivate(context(request))).rejects.toThrow(UnauthorizedException);
    const failure = new SessionAuthGuard({ authenticate: vi.fn().mockRejectedValue(new Error('db')) } as never);
    await expect(failure.canActivate(context(request))).rejects.toThrow('db');
  });

  it('rejects a missing token and evaluates optional and required roles', async () => {
    const guard = new SessionAuthGuard({ authenticate: vi.fn() } as never);
    await expect(guard.canActivate(context({ headers: {} }))).rejects.toThrow(UnauthorizedException);

    const noRoles = new RolesGuard({ getAllAndOverride: () => undefined } as never);
    expect(noRoles.canActivate(context({ headers: {} }))).toBe(true);
    const required = new RolesGuard({ getAllAndOverride: () => ['ADMIN'] } as never);
    expect(required.canActivate(context({ headers: {}, user: { roles: ['CUSTOMER'] } }))).toBe(false);
    expect(required.canActivate(context({ headers: {}, user: { roles: ['ADMIN'] } }))).toBe(true);
  });
});
