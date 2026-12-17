import { describe, expect, it, vi } from 'vitest';
import { CreateIdentitySchema1700000000000 } from './1700000000000-CreateIdentitySchema.js';
import { CreateSessionsAndRoles1700000001000 } from './1700000001000-CreateSessionsAndRoles.js';
import { WidenPersonCedula1700000002000 } from './1700000002000-WidenPersonCedula.js';

describe('identity schema migrations', () => {
  it('creates and drops the identity schema tables', async () => {
    const query = vi.fn().mockResolvedValue([]);
    const runner = { query } as never;
    await new CreateIdentitySchema1700000000000().up(runner);
    expect(query).toHaveBeenCalledTimes(5);
    expect(query.mock.calls.map(([sql]) => String(sql))).toEqual(expect.arrayContaining([
      expect.stringContaining('CREATE TABLE "person"'),
      expect.stringContaining('CREATE TABLE "business_account"'),
    ]));
    query.mockClear();
    await new CreateIdentitySchema1700000000000().down(runner);
    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      'DROP TABLE "business_account"', 'DROP TABLE "user_role"', 'DROP TABLE "role"',
      'DROP TABLE "app_user"', 'DROP TABLE "person"',
    ]);
  });

  it('creates sessions, inserts roles, assigns customers and removes the schema', async () => {
    const query = vi.fn().mockImplementation(async (sql: string) =>
      sql.includes('SELECT "id" FROM "role"') ? [{ id: 'customer-role' }] : [],
    );
    const runner = { query } as never;
    await new CreateSessionsAndRoles1700000001000().up(runner);
    expect(query).toHaveBeenCalledTimes(9);
    expect(query.mock.calls.filter(([sql]) => String(sql).includes('INSERT INTO "role"'))).toHaveLength(4);
    expect(query.mock.calls.at(-1)?.[1]).toEqual(['customer-role']);
    query.mockClear();
    await new CreateSessionsAndRoles1700000001000().down(runner);
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('widens the identity and safely narrows when no long identifiers exist', async () => {
    const query = vi.fn().mockResolvedValue([{ contains_long_person_id: false }]);
    const runner = { query } as never;
    const migration = new WidenPersonCedula1700000002000();
    await migration.up(runner);
    query.mockClear();
    await migration.down(runner);
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[1]?.[0]).toContain('varchar(10)');
  });
});
