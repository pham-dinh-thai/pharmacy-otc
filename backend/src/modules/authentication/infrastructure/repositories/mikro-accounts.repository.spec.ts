import { describe, expect, it, jest } from '@jest/globals';
import type { EntityManager } from '@mikro-orm/postgresql';
import { MikroAccountsRepository } from './mikro-accounts.repository';
import { MikroAccount } from '../entities/mikro-account.entity';

const USER_ID_1 = '4e770b20-0ab6-494a-9bfd-e475e07c7a17';
const USER_ID_2 = '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d';

const mikroAccount = (userId: string): MikroAccount =>
  Object.assign(new MikroAccount(), {
    id: userId,
    userId,
    password: 'hashed',
    isActive: true,
    mustChangePassword: false,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

describe('MikroAccountsRepository', () => {
  describe('findByUserIds', () => {
    it('loads accounts in one IN query and returns a map keyed by userId', async () => {
      const find = jest
        .fn<(entity: unknown, where: unknown) => Promise<MikroAccount[]>>()
        .mockResolvedValue([mikroAccount(USER_ID_2), mikroAccount(USER_ID_1)]);
      const repository = new MikroAccountsRepository({
        find,
      } as unknown as EntityManager);

      const result = await repository.findByUserIds([USER_ID_1, USER_ID_2]);

      expect(find).toHaveBeenCalledTimes(1);
      expect(find).toHaveBeenCalledWith(MikroAccount, {
        userId: { $in: [USER_ID_1, USER_ID_2] },
      });
      expect([...result.keys()].sort()).toEqual([USER_ID_1, USER_ID_2].sort());
    });

    it('returns an empty map without querying when userIds is empty', async () => {
      const find = jest.fn();
      const repository = new MikroAccountsRepository({
        find,
      } as unknown as EntityManager);

      await expect(repository.findByUserIds([])).resolves.toEqual(new Map());
      expect(find).not.toHaveBeenCalled();
    });
  });
});
