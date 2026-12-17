import { UnauthorizedException } from '@nestjs/common';
import type { ArgumentsHost, ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { SessionError } from './domain/session-error.js';
import {
  extractSessionToken,
  RolesGuard,
  SessionAuthGuard,
} from './session-auth.guard.js';
import type { AuthenticatedRequest } from './session-auth.guard.js';
import { SessionExceptionFilter } from './session-exception.filter.js';
import { SessionController } from './session.controller.js';
import type { SessionService } from './session.service.js';

const principal = {
  userId: 'user',
  username: 'ana',
  roles: ['CUSTOMER'],
  estado_verificacion: 'APPROVED',
  estado_solicitud: null,
};

function http(headers: AuthenticatedRequest['headers'] = {}) {
  const request = { headers } as AuthenticatedRequest;
  const response = { setHeader: vi.fn(), status: vi.fn(), json: vi.fn() };
  response.status.mockReturnValue(response);
  const context = {
    getClass: vi.fn(),
    getHandler: vi.fn(),
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
  return { request, response, context };
}

describe('session HTTP adapters', () => {
  const authenticate = vi.fn();
  const login = vi.fn();
  const logout = vi.fn();
  const sessions = { authenticate, login, logout } as unknown as SessionService;

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    [
      { authorization: 'Bearer  header ', cookie: 'sureno_session=cookie' },
      'header',
    ],
    [{ authorization: 'Bearer  ', cookie: 'sureno_session=cookie' }, undefined],
    [{ cookie: 'theme=dark; sureno_session=a%2Fb' }, 'a/b'],
    [{ cookie: 'theme=dark' }, undefined],
    [{}, undefined],
  ])('selects and decodes the session token from %j', (headers, token) => {
    expect(extractSessionToken(http(headers).request)).toBe(token);
  });

  it('rejects malformed token encoding', () => {
    expect(() =>
      extractSessionToken(http({ cookie: 'sureno_session=%' }).request),
    ).toThrow(UnauthorizedException);
  });

  it('attaches the principal and renews the cookie after authentication', async () => {
    const { request, response, context } = http({
      authorization: 'Bearer active',
    });
    authenticate.mockResolvedValue({ principal, idleTimeoutMinutes: 30 });
    await expect(
      new SessionAuthGuard(sessions).canActivate(context),
    ).resolves.toBe(true);
    expect(authenticate).toHaveBeenCalledWith('active');
    expect(request.user).toEqual(principal);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.stringContaining(
        'sureno_session=active; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800',
      ),
    );
  });

  it('rejects missing tokens and translates only session errors to unauthorized', async () => {
    const guard = new SessionAuthGuard(sessions);
    await expect(guard.canActivate(http().context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(authenticate).not.toHaveBeenCalled();

    const context = http({ authorization: 'Bearer active' }).context;
    const unexpected = new Error('repository unavailable');
    authenticate
      .mockRejectedValueOnce(new SessionError('expired'))
      .mockRejectedValueOnce(unexpected);
    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(guard.canActivate(context)).rejects.toBe(unexpected);
  });

  it('checks the authenticated roles only when the route declares requirements', () => {
    const getAllAndOverride = vi
      .fn()
      .mockReturnValueOnce(undefined)
      .mockReturnValueOnce(['ADMIN', 'CUSTOMER'])
      .mockReturnValue(['ADMIN']);
    const guard = new RolesGuard({ getAllAndOverride } as unknown as Reflector);
    const unauthenticated = http();
    const authenticated = http();
    authenticated.request.user = principal;

    expect(guard.canActivate(unauthenticated.context)).toBe(true);
    expect(guard.canActivate(authenticated.context)).toBe(true);
    expect(guard.canActivate(authenticated.context)).toBe(false);
    expect(guard.canActivate(unauthenticated.context)).toBe(false);
  });

  it.each([
    ['production', 'false', true],
    ['test', 'true', true],
    ['test', 'false', false],
  ])(
    'returns public data and sets and clears the session cookie in %s with the Secure override %s',
    async (nodeEnv, secureOverride, secure) => {
      vi.stubEnv('NODE_ENV', nodeEnv);
      vi.stubEnv('AUTH_COOKIE_SECURE', secureOverride);
      const controller = new SessionController(sessions);
      const { request, response } = http({ cookie: 'sureno_session=a%2Fb' });
      const res = response as unknown as Response;
      const body = { username: 'ana', password: 'password' };
      const user = { user_id: 'user', username: 'ana', roles: ['CUSTOMER'] };
      login.mockResolvedValue({ user, token: 'a/b', idleTimeoutMinutes: 15 });
      const secureAttribute = secure ? '; Secure' : '';

      await expect(controller.login(body, res)).resolves.toEqual({
        ...user,
        session_expires_in_seconds: 900,
      });
      expect(login).toHaveBeenCalledWith(body);
      expect(response.setHeader).toHaveBeenLastCalledWith(
        'Set-Cookie',
        `sureno_session=a%2Fb; Path=/; HttpOnly; SameSite=Lax; Max-Age=900${secureAttribute}`,
      );
      await controller.logout(request, res);
      expect(logout).toHaveBeenCalledWith('a/b');
      expect(response.setHeader).toHaveBeenLastCalledWith(
        'Set-Cookie',
        `sureno_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureAttribute}`,
      );
      request.user = principal;
      expect(controller.me(request)).toBe(principal);
    },
  );

  it('formats session errors as HTTP 401', () => {
    const { context, response } = http();
    new SessionExceptionFilter().catch(
      new SessionError('expired'),
      context as ArgumentsHost,
    );
    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: 401,
      message: 'expired',
      error: 'Unauthorized',
    });
  });
});
