import type { DataSource } from 'typeorm';
import type { IdentityRegistration } from '../../application/identity.repository.js';
import { BusinessAccount } from '../../entities/business-account.entity.js';
import { Person } from '../../entities/person/person.entity.js';
import { AppUser } from '../../entities/user/app-user.entity.js';
import { TypeOrmIdentityRepository } from './typeorm-identity.repository.js';

const person = {
  cedula: '1710034065',
  nombres: 'Andrea',
  apellidos: 'Paredes',
  fecha_nacimiento: '1995-04-21',
  telefono: '0991234567',
  email_contacto: null,
  username: 'andrea',
};
const individual = {
  registration: person,
  passwordHash: 'stored-hash',
  tipoCliente: 'B2C',
} satisfies IdentityRegistration;
const business = {
  ...individual,
  registration: {
    ...person,
    ruc: '1791234567001',
    razon_social: 'Comercial Sureño',
    direccion_negocio: 'Quito',
  },
  tipoCliente: 'B2B',
} satisfies IdentityRegistration;

function createRepository() {
  const manager = {
    findOneBy: vi.fn().mockResolvedValue(null),
    create: vi.fn((_entity: unknown, fields: object) => fields),
    save: vi.fn(),
  };
  const transaction = vi.fn(<T>(work: (db: typeof manager) => Promise<T>) =>
    work(manager),
  );
  const repository = new TypeOrmIdentityRepository({
    transaction,
  } as unknown as DataSource);
  return { repository, manager, transaction };
}

describe('TypeOrmIdentityRepository registration conflicts', () => {
  it.each([
    [Person, 'La cédula ya está registrada.'],
    [AppUser, 'El nombre de usuario ya está registrado.'],
    [BusinessAccount, 'El RUC ya tiene una solicitud registrada.'],
  ])(
    'rejects an existing %s before persisting a business request',
    async (entity, message) => {
      const { repository, manager } = createRepository();
      manager.findOneBy.mockImplementation(async (target: unknown) =>
        entity === target ? { id: 'existing' } : null,
      );

      await expect(repository.register(business)).rejects.toMatchObject({
        code: 'conflict',
        message,
      });
      expect(manager.save).not.toHaveBeenCalled();
    },
  );

  it('returns an internal error when the required customer role is missing', async () => {
    const { repository } = createRepository();
    await expect(repository.register(individual)).rejects.toMatchObject({
      code: 'internal',
      message: 'No están configurados los roles de MS01.',
    });
  });

  it('propagates unexpected transaction failures', async () => {
    const { repository, transaction } = createRepository();
    const error = new Error('connection closed');
    transaction.mockRejectedValueOnce(error);

    await expect(repository.register(individual)).rejects.toBe(error);
  });
});
