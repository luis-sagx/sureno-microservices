import { describe, expect, it } from 'vitest';
import { ScryptPasswordHasher, hashPassword, verifyPassword } from './scrypt-password-hasher.js';

describe('scrypt password hashing', () => {
  it('hashes and verifies passwords through the adapter and convenience function', async () => {
    const stored = await new ScryptPasswordHasher().hash('secret');
    expect(stored).toMatch(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
    await expect(verifyPassword('secret', stored)).resolves.toBe(true);
    await expect(verifyPassword('wrong', stored)).resolves.toBe(false);
    const wrapped = await hashPassword('other');
    await expect(verifyPassword('other', wrapped)).resolves.toBe(true);
  });

  it.each(['', 'bcrypt$salt$key', 'scrypt$short$' + '0'.repeat(128), 'scrypt$' + '0'.repeat(32) + '$short'])(
    'rejects malformed encoded hashes (%s)', async (stored) => {
      await expect(verifyPassword('secret', stored)).resolves.toBe(false);
    },
  );
});
