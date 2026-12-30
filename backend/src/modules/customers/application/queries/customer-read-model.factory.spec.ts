import { describe, expect, it, jest } from '@jest/globals';
import { User } from '../../../users/domain/user.aggregate';
import { UserByIdNotFoundException } from '../../../users/domain/exceptions/user.exceptions';
import type { IUsersRepository } from '../../../users/domain/users.repository';
import { Customer } from '../../domain/customer.aggregate';
import { CustomerReadModelFactory } from './customer-read-model.factory';

const CUSTOMER_ID_1 = '4e770b20-0ab6-494a-9bfd-e475e07c7a17';
const CUSTOMER_ID_2 = 'a26baada-37fd-48bf-a366-b465eb7ff608';
const USER_ID_1 = '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d';
const USER_ID_2 = '1f2e3d4c-5b6a-4978-8877-665544332211';

const user = (id: string, email: string): User =>
  User.fromPersistent({
    id,
    firstName: 'Nguyen',
    lastName: 'Van A',
    email,
    roleIds: [],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

const customer = (id: string, userId: string): Customer =>
  Customer.fromPersistent({
    id,
    userId,
    phones: [
      {
        id: '9b781a20-0ab6-494a-9bfd-e475e07c7a17',
        phone: '0900000001',
        isPrimary: true,
      },
    ],
    addresses: [
      {
        id: '6f88c331-1bc7-4d5e-8e1f-a7c2d9e40b11',
        address: '123 Test St',
        isDefault: true,
      },
    ],
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

const setup = (usersById: Map<string, User> = new Map()) => {
  const findByIds = jest
    .fn<IUsersRepository['findByIds']>()
    .mockResolvedValue(usersById);
  const usersRepository = {
    findByIds,
  } as unknown as IUsersRepository;

  return {
    factory: new CustomerReadModelFactory(usersRepository),
    findByIds,
  };
};

describe('CustomerReadModelFactory', () => {
  describe('createMany', () => {
    it('fetches users once by unique ids and preserves customer order', async () => {
      const users = new Map([
        [USER_ID_1, user(USER_ID_1, 'a@example.com')],
        [USER_ID_2, user(USER_ID_2, 'b@example.com')],
      ]);
      const { factory, findByIds } = setup(users);
      const customers = [
        customer(CUSTOMER_ID_2, USER_ID_2),
        customer(CUSTOMER_ID_1, USER_ID_1),
        customer(CUSTOMER_ID_2, USER_ID_2),
      ];

      const result = await factory.createMany(customers);

      expect(findByIds).toHaveBeenCalledTimes(1);
      expect(findByIds).toHaveBeenCalledWith([USER_ID_2, USER_ID_1]);
      expect(result.map((r) => r.id)).toEqual([
        CUSTOMER_ID_2,
        CUSTOMER_ID_1,
        CUSTOMER_ID_2,
      ]);
      expect(result[0]).toMatchObject({
        userId: USER_ID_2,
        email: 'b@example.com',
        phones: [{ phone: '0900000001', isPrimary: true }],
        addresses: [{ address: '123 Test St', isDefault: true }],
      });
    });

    it('throws UserByIdNotFoundException when a customer user is missing', async () => {
      const { factory } = setup(new Map());

      await expect(
        factory.createMany([customer(CUSTOMER_ID_1, USER_ID_1)]),
      ).rejects.toBeInstanceOf(UserByIdNotFoundException);
    });

    it('returns empty array and skips repository when customers is empty', async () => {
      const { factory, findByIds } = setup();

      await expect(factory.createMany([])).resolves.toEqual([]);
      expect(findByIds).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('maps a single customer via createMany', async () => {
      const { factory, findByIds } = setup(
        new Map([[USER_ID_1, user(USER_ID_1, 'a@example.com')]]),
      );

      const result = await factory.create(customer(CUSTOMER_ID_1, USER_ID_1));

      expect(findByIds).toHaveBeenCalledTimes(1);
      expect(result.id).toBe(CUSTOMER_ID_1);
    });
  });
});
