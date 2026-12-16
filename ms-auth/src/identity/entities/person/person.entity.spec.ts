import { getMetadataArgsStorage } from 'typeorm';
import { Person } from './person.entity.js';
import { AppUser } from '../user/app-user.entity.js';
import { Role } from '../role/role.entity.js';
import { UserRole } from '../role/user-role.entity.js';

describe('identity entity organization', () => {
  it('keeps person, user, and role entities mapped to their existing tables', () => {
    const expectedTables = new Map([
      [Person, 'person'],
      [AppUser, 'app_user'],
      [Role, 'role'],
      [UserRole, 'user_role'],
    ]);

    for (const [target, tableName] of expectedTables) {
      expect(
        getMetadataArgsStorage().tables.find((table) => table.target === target)
          ?.name,
      ).toBe(tableName);
    }
  });
});
