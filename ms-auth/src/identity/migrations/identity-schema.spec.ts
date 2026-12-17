import type { QueryRunner } from 'typeorm';
import { CreateIdentitySchema1700000000000 } from './1700000000000-CreateIdentitySchema.js';
import { CreateSessionsAndRoles1700000001000 } from './1700000001000-CreateSessionsAndRoles.js';

function recordQueries() {
  const query = vi
    .fn<(sql: string, parameters?: string[]) => Promise<unknown>>()
    .mockResolvedValue(undefined);
  const runner = { query } as unknown as QueryRunner;
  const statements = () =>
    query.mock.calls.map(([sql]) => sql.replace(/\s+/g, ' ').trim());
  return { query, runner, statements };
}

describe('CreateIdentitySchema1700000000000', () => {
  const migration = new CreateIdentitySchema1700000000000();

  it('creates identity tables before the tables that reference them', async () => {
    const { runner, statements } = recordQueries();
    await migration.up(runner);

    expect(
      statements().map((sql) => sql.match(/^CREATE TABLE "(\w+)"/)?.[1]),
    ).toEqual(['person', 'app_user', 'role', 'user_role', 'business_account']);
    const [person, user, , userRole, account] = statements();
    expect(person).toContain('UNIQUE ("cedula")');
    expect(user).toContain('UNIQUE ("username")');
    expect(user).toContain('REFERENCES "person" ("id") ON DELETE CASCADE');
    expect(userRole).toContain('PRIMARY KEY ("user_id", "role_id")');
    expect(userRole).toContain('REFERENCES "role" ("id") ON DELETE CASCADE');
    expect(account).toContain('UNIQUE ("ruc")');
    expect(account).toContain(
      'FOREIGN KEY ("revisado_por_user_id") REFERENCES "app_user" ("id") ON DELETE SET NULL',
    );
  });

  it('drops dependent tables before referenced tables on rollback', async () => {
    const { runner, statements } = recordQueries();
    await migration.down(runner);

    expect(statements()).toEqual([
      'DROP TABLE "business_account"',
      'DROP TABLE "user_role"',
      'DROP TABLE "role"',
      'DROP TABLE "app_user"',
      'DROP TABLE "person"',
    ]);
  });
});

describe('CreateSessionsAndRoles1700000001000', () => {
  const migration = new CreateSessionsAndRoles1700000001000();

  it('creates owned sessions and backfills existing users with the customer role', async () => {
    const { query, runner, statements } = recordQueries();
    query.mockImplementation(async (sql) =>
      sql.startsWith('SELECT "id" FROM "role"')
        ? [{ id: 'existing-customer-role' }]
        : undefined,
    );

    await migration.up(runner);

    const [createSession, userIndex, expiryIndex] = statements();
    expect(createSession).toContain('CREATE TABLE "auth_session"');
    expect(createSession).toContain(
      'REFERENCES "app_user" ("id") ON DELETE CASCADE',
    );
    expect(createSession).toContain('"expira_en" timestamptz NOT NULL');
    expect(userIndex).toContain('ON "auth_session" ("user_id")');
    expect(expiryIndex).toContain('ON "auth_session" ("expira_en")');

    const seededRoles = query.mock.calls.filter(([sql]) =>
      sql.startsWith('INSERT INTO "role"'),
    );
    expect(seededRoles.map(([, values]) => values?.[1])).toEqual([
      'CUSTOMER',
      'CUSTOMER_B2B',
      'ADMIN',
      'DISPATCH',
    ]);
    for (const [sql] of seededRoles) {
      expect(sql).toContain('ON CONFLICT ("codigo") DO NOTHING');
    }
    expect(query).toHaveBeenCalledWith(
      'SELECT "id" FROM "role" WHERE "codigo" = $1',
      ['CUSTOMER'],
    );
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining('SELECT "id", $1 FROM "app_user"'),
      ['existing-customer-role'],
    );
  });

  it('removes only the seeded roles and their assignments on rollback', async () => {
    const { runner, statements } = recordQueries();
    await migration.down(runner);

    const seededRoles = "IN ('CUSTOMER', 'CUSTOMER_B2B', 'ADMIN', 'DISPATCH')";
    expect(statements()).toEqual([
      'DROP TABLE "auth_session"',
      `DELETE FROM "user_role" WHERE "role_id" IN (SELECT "id" FROM "role" WHERE "codigo" ${seededRoles})`,
      `DELETE FROM "role" WHERE "codigo" ${seededRoles}`,
    ]);
  });
});
