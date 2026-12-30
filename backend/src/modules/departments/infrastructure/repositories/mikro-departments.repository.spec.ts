import { describe, expect, it, jest } from '@jest/globals';
import type { EntityManager } from '@mikro-orm/core';
import { MikroDepartmentsRepository } from './mikro-departments.repository';
import { MikroDepartment } from '../entities/mikro-department.entity';

const DEPT_ID_1 = '4e770b20-0ab6-494a-9bfd-e475e07c7a17';
const DEPT_ID_2 = '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d';

const mikroDepartment = (id: string): MikroDepartment =>
  Object.assign(new MikroDepartment(), {
    id,
    name: `Dept ${id}`,
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

describe('MikroDepartmentsRepository', () => {
  describe('findByIds', () => {
    it('loads departments in one IN query and returns a map keyed by id', async () => {
      const find = jest
        .fn<(entity: unknown, where: unknown) => Promise<MikroDepartment[]>>()
        .mockResolvedValue([mikroDepartment(DEPT_ID_1)]);
      const repository = new MikroDepartmentsRepository({
        find,
      } as unknown as EntityManager);

      const result = await repository.findByIds([DEPT_ID_1, DEPT_ID_2]);

      expect(find).toHaveBeenCalledTimes(1);
      expect(find).toHaveBeenCalledWith(MikroDepartment, {
        id: { $in: [DEPT_ID_1, DEPT_ID_2] },
      });
      expect([...result.keys()]).toEqual([DEPT_ID_1]);
    });

    it('returns an empty map without querying when ids is empty', async () => {
      const find = jest.fn();
      const repository = new MikroDepartmentsRepository({
        find,
      } as unknown as EntityManager);

      await expect(repository.findByIds([])).resolves.toEqual(new Map());
      expect(find).not.toHaveBeenCalled();
    });
  });
});
