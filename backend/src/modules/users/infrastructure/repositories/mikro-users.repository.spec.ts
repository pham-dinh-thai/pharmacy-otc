import { describe, expect, it, jest } from '@jest/globals';
import type { EntityManager } from '@mikro-orm/core';
import { MikroUsersRepository } from './mikro-users.repository';
import { MikroUser } from '../entities/mikro-user.entity';

const USER_ID_1 = '4e770b20-0ab6-494a-9bfd-e475e07c7a17';
const USER_ID_2 = '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d';

const mikroUser = (id: string): MikroUser =>
  Object.assign(new MikroUser(), {
    id,
    firstName: 'Nguyen',
    lastName: 'Van A',
    email: `${id}@example.com`,
    roleIds: [],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

describe('MikroUsersRepository', () => {
  describe('findByIds', () => {
    it('loads users in one IN query and returns a map keyed by id', async () => {
      const find = jest
        .fn<(entity: unknown, where: unknown) => Promise<MikroUser[]>>()
        .mockResolvedValue([mikroUser(USER_ID_2), mikroUser(USER_ID_1)]);
      const repository = new MikroUsersRepository({
        find,
      } as unknown as EntityManager);

      const result = await repository.findByIds([USER_ID_1, USER_ID_2]);

      expect(find).toHaveBeenCalledTimes(1);
      expect(find).toHaveBeenCalledWith(MikroUser, {
        id: { $in: [USER_ID_1, USER_ID_2] },
      });
      expect([...result.keys()].sort()).toEqual([USER_ID_1, USER_ID_2].sort());
    });

    it('returns an empty map without querying when ids is empty', async () => {
      const find = jest.fn();
      const repository = new MikroUsersRepository({
        find,
      } as unknown as EntityManager);

      await expect(repository.findByIds([])).resolves.toEqual(new Map());
      expect(find).not.toHaveBeenCalled();
    });
  });
});
