import { describe, expect, it, jest } from '@jest/globals';
import { Account } from '../../../authentication/domain/account.aggregate';
import { AccountNotFoundException } from '../../../authentication/domain/exceptions/authentication.exceptions';
import type { IAccountsRepository } from '../../../authentication/domain/accounts.repository';
import { Department } from '../../../departments/domain/department.aggregate';
import { DepartmentNotFoundException } from '../../../departments/domain/exceptions/department.exceptions';
import type { IDepartmentsRepository } from '../../../departments/domain/departments.repository';
import { User } from '../../../users/domain/user.aggregate';
import { UserByIdNotFoundException } from '../../../users/domain/exceptions/user.exceptions';
import type { IUsersRepository } from '../../../users/domain/users.repository';
import { Employee } from '../../domain/employee.aggregate';
import { EmployeeStatus } from '../../domain/enums/employee-status.enum';
import { EmployeeReadModelFactory } from './employee-read-model.factory';

const EMPLOYEE_ID_1 = 'b3d7f2a8-7a0e-4f1c-9c1a-4d3f5e6a7b8c';
const EMPLOYEE_ID_2 = '4e770b20-0ab6-494a-9bfd-e475e07c7a17';
const USER_ID_1 = '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d';
const USER_ID_2 = '1f2e3d4c-5b6a-4978-8877-665544332211';
const DEPARTMENT_ID_1 = '9b781a20-0ab6-494a-9bfd-e475e07c7a17';
const DEPARTMENT_ID_2 = '6f88c331-1bc7-4d5e-8e1f-a7c2d9e40b11';
const CREATED_AT = new Date('2026-01-01T00:00:00Z');

const user = (id: string, email: string): User =>
  User.fromPersistent({
    id,
    firstName: 'Nguyen',
    lastName: 'Van A',
    email,
    roleIds: [],
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  });

const department = (id: string, name: string): Department =>
  Department.fromPersistent({
    id,
    name,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  });

const account = (userId: string, isActive = true): Account =>
  Account.fromPersistent({
    id: userId,
    userId,
    password: 'hashed-password',
    isActive,
    mustChangePassword: false,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  });

const employee = (id: string, userId: string, departmentId: string): Employee =>
  Employee.fromPersistent({
    id,
    userId,
    departmentId,
    position: null,
    status: EmployeeStatus.WORKING,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  });

const setup = (overrides?: {
  users?: Map<string, User>;
  departments?: Map<string, Department>;
  accounts?: Map<string, Account>;
}) => {
  const findUsersByIds = jest
    .fn<IUsersRepository['findByIds']>()
    .mockResolvedValue(overrides?.users ?? new Map());
  const findDepartmentsByIds = jest
    .fn<IDepartmentsRepository['findByIds']>()
    .mockResolvedValue(overrides?.departments ?? new Map());
  const findAccountsByUserIds = jest
    .fn<IAccountsRepository['findByUserIds']>()
    .mockResolvedValue(overrides?.accounts ?? new Map());

  const factory = new EmployeeReadModelFactory(
    { findByIds: findUsersByIds } as unknown as IUsersRepository,
    {
      findByIds: findDepartmentsByIds,
    } as unknown as IDepartmentsRepository,
    {
      findByUserIds: findAccountsByUserIds,
    } as unknown as IAccountsRepository,
  );

  return {
    factory,
    findUsersByIds,
    findDepartmentsByIds,
    findAccountsByUserIds,
  };
};

const fullMaps = () => ({
  users: new Map([
    [USER_ID_1, user(USER_ID_1, 'a@example.com')],
    [USER_ID_2, user(USER_ID_2, 'b@example.com')],
  ]),
  departments: new Map([
    [DEPARTMENT_ID_1, department(DEPARTMENT_ID_1, 'Pharmacy')],
    [DEPARTMENT_ID_2, department(DEPARTMENT_ID_2, 'Warehouse')],
  ]),
  accounts: new Map([
    [USER_ID_1, account(USER_ID_1, true)],
    [USER_ID_2, account(USER_ID_2, false)],
  ]),
});

describe('EmployeeReadModelFactory', () => {
  describe('createMany', () => {
    it('batches unique user, department and account ids and preserves employee order', async () => {
      const {
        factory,
        findUsersByIds,
        findDepartmentsByIds,
        findAccountsByUserIds,
      } = setup(fullMaps());

      const result = await factory.createMany([
        employee(EMPLOYEE_ID_2, USER_ID_2, DEPARTMENT_ID_1),
        employee(EMPLOYEE_ID_1, USER_ID_1, DEPARTMENT_ID_2),
      ]);

      expect(findUsersByIds).toHaveBeenCalledTimes(1);
      expect(findUsersByIds).toHaveBeenCalledWith([USER_ID_2, USER_ID_1]);
      expect(findDepartmentsByIds).toHaveBeenCalledTimes(1);
      expect(findDepartmentsByIds).toHaveBeenCalledWith([
        DEPARTMENT_ID_1,
        DEPARTMENT_ID_2,
      ]);
      expect(findAccountsByUserIds).toHaveBeenCalledTimes(1);
      expect(findAccountsByUserIds).toHaveBeenCalledWith([
        USER_ID_2,
        USER_ID_1,
      ]);

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        id: EMPLOYEE_ID_2,
        userId: USER_ID_2,
        email: 'b@example.com',
        departmentId: DEPARTMENT_ID_1,
        departmentName: 'Pharmacy',
        isActive: false,
      });
      expect(result[1]).toMatchObject({
        id: EMPLOYEE_ID_1,
        departmentName: 'Warehouse',
        isActive: true,
      });
    });

    it('deduplicates shared department ids across employees', async () => {
      const maps = fullMaps();
      maps.departments.delete(DEPARTMENT_ID_2);
      const { factory, findDepartmentsByIds } = setup(maps);

      await factory.createMany([
        employee(EMPLOYEE_ID_1, USER_ID_1, DEPARTMENT_ID_1),
        employee(EMPLOYEE_ID_2, USER_ID_2, DEPARTMENT_ID_1),
      ]);

      expect(findDepartmentsByIds).toHaveBeenCalledWith([DEPARTMENT_ID_1]);
    });

    it('throws when user, department or account is missing', async () => {
      const items = [employee(EMPLOYEE_ID_1, USER_ID_1, DEPARTMENT_ID_1)];

      await expect(
        setup(fullMaps()).factory.createMany(items),
      ).resolves.toHaveLength(1);

      const missingUser = fullMaps();
      missingUser.users.clear();
      await expect(
        setup(missingUser).factory.createMany(items),
      ).rejects.toBeInstanceOf(UserByIdNotFoundException);

      const missingDept = fullMaps();
      missingDept.departments.clear();
      await expect(
        setup(missingDept).factory.createMany(items),
      ).rejects.toBeInstanceOf(DepartmentNotFoundException);

      const missingAccount = fullMaps();
      missingAccount.accounts.clear();
      await expect(
        setup(missingAccount).factory.createMany(items),
      ).rejects.toBeInstanceOf(AccountNotFoundException);
    });

    it('skips all repositories when employees is empty', async () => {
      const {
        factory,
        findUsersByIds,
        findDepartmentsByIds,
        findAccountsByUserIds,
      } = setup();

      await expect(factory.createMany([])).resolves.toEqual([]);
      expect(findUsersByIds).not.toHaveBeenCalled();
      expect(findDepartmentsByIds).not.toHaveBeenCalled();
      expect(findAccountsByUserIds).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('maps a single employee using batched lookups', async () => {
      const { factory, findUsersByIds } = setup(fullMaps());

      const result = await factory.create(
        employee(EMPLOYEE_ID_1, USER_ID_1, DEPARTMENT_ID_1),
      );

      expect(findUsersByIds).toHaveBeenCalledTimes(1);
      expect(result.id).toBe(EMPLOYEE_ID_1);
    });
  });
});
