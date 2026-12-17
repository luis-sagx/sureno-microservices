import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import {
  IDENTITY_REPOSITORY,
  PASSWORD_HASHER,
} from './application/identity.tokens.js';
import { IdentityModule } from './identity.module.js';
import { IdentityService } from './identity.service.js';
import { TypeOrmIdentityRepository } from './infrastructure/persistence/typeorm-identity.repository.js';
import { ScryptPasswordHasher } from './infrastructure/security/scrypt-password-hasher.js';
import {
  CREDENTIAL_VERIFIER,
  SESSION_REPOSITORY,
  SESSION_TOKEN_SERVICE,
} from '../sessions/application/session.tokens.js';
import { TypeOrmSessionRepository } from '../sessions/infrastructure/persistence/typeorm-session.repository.js';
import { HmacSessionTokenAdapter } from '../sessions/infrastructure/security/hmac-session-token.adapter.js';
import { ScryptCredentialVerifier } from '../sessions/infrastructure/security/scrypt-credential-verifier.js';
import { SessionService } from '../sessions/session.service.js';

describe('IdentityModule provider wiring', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('connects both application services to their adapters without opening a database', async () => {
    vi.stubEnv(
      'AUTH_SESSION_SECRET',
      'unit-tests-only-signing-secret-for-module-wiring',
    );
    const pending = {
      people: [{ person_id: 'pending' }],
      business_accounts: [],
    };
    const identityRepository = {
      listPendingReviews: vi.fn().mockResolvedValue(pending),
    };
    const sessionRepository = {
      revokeSession: vi.fn().mockResolvedValue(undefined),
    };

    const module = await Test.createTestingModule({ imports: [IdentityModule] })
      .overrideProvider(TypeOrmIdentityRepository)
      .useValue(identityRepository)
      .overrideProvider(TypeOrmSessionRepository)
      .useValue(sessionRepository)
      .compile();

    try {
      expect(module.get(IDENTITY_REPOSITORY)).toBe(identityRepository);
      expect(module.get(PASSWORD_HASHER)).toBeInstanceOf(ScryptPasswordHasher);
      expect(module.get(SESSION_REPOSITORY)).toBe(sessionRepository);
      expect(module.get(CREDENTIAL_VERIFIER)).toBeInstanceOf(
        ScryptCredentialVerifier,
      );

      const tokenAdapter = module.get<HmacSessionTokenAdapter>(
        SESSION_TOKEN_SERVICE,
      );
      expect(tokenAdapter).toBeInstanceOf(HmacSessionTokenAdapter);
      await expect(
        module.get(IdentityService).listPendingReviews(),
      ).resolves.toBe(pending);
      const userId = randomUUID();
      const { sessionId, token } = await tokenAdapter.issue(userId);
      await module.get(SessionService).logout(token);
      expect(sessionRepository.revokeSession).toHaveBeenCalledWith(
        sessionId,
        userId,
      );
    } finally {
      await module.close();
    }
  });
});
