import { Inject, Injectable } from '@nestjs/common';
import { AccountNotFoundException } from '../../../authentication/domain/exceptions/authentication.exceptions';
import { DepartmentNotFoundException } from '../../../departments/domain/exceptions/department.exceptions';
import { UserByIdNotFoundException } from '../../../users/domain/exceptions/user.exceptions';
import { Employee } from '../../domain/employee.aggregate';
import { EmployeeReadModel } from './employee.read-model';
import {
  USERS_REPOSITORY,
  type IUsersRepository,
} from '../../../users/domain/users.repository';
import type { User } from '../../../users/domain/user.aggregate';
import {
  DEPARTMENTS_REPOSITORY,
  type IDepartmentsRepository,
} from '../../../departments/domain/departments.repository';
import type { Department } from '../../../departments/domain/department.aggregate';
import {
  ACCOUNTS_REPOSITORY,
  type IAccountsRepository,
} from '../../../authentication/domain/accounts.repository';
import type { Account } from '../../../authentication/domain/account.aggregate';

@Injectable()
export class EmployeeReadModelFactory {
  public constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: IUsersRepository,

    @Inject(DEPARTMENTS_REPOSITORY)
    private readonly departmentsRepository: IDepartmentsRepository,

    @Inject(ACCOUNTS_REPOSITORY)
    private readonly accountsRepository: IAccountsRepository,
  ) {}

  public async create(employee: Employee): Promise<EmployeeReadModel> {
    const [result] = await this.createMany([employee]);

    return result;
  }

  public async createMany(employees: Employee[]): Promise<EmployeeReadModel[]> {
    if (employees.length === 0) return [];

    const userIds = [
      ...new Set(employees.map((employee) => employee.getUserId())),
    ];
    const departmentIds = [
      ...new Set(employees.map((employee) => employee.getDepartmentId())),
    ];

    const [users, departments, accounts] = await Promise.all([
      this.usersRepository.findByIds(userIds),
      this.departmentsRepository.findByIds(departmentIds),
      this.accountsRepository.findByUserIds(userIds),
    ]);

    return employees.map((employee) => {
      const user = users.get(employee.getUserId());
      const department = departments.get(employee.getDepartmentId());
      const account = accounts.get(employee.getUserId());

      if (!user) {
        throw new UserByIdNotFoundException(
          employee.getUserId(),
          `User id ${employee.getUserId()} for employee ${employee.getId()} not found`,
        );
      }

      if (!department) {
        throw new DepartmentNotFoundException(
          employee.getDepartmentId(),
          `Department id ${employee.getDepartmentId()} for employee ${employee.getId()} not found`,
        );
      }

      if (!account) {
        throw new AccountNotFoundException(employee.getUserId());
      }

      return this.toReadModel(employee, user, department, account);
    });
  }

  private toReadModel(
    employee: Employee,
    user: User,
    department: Department,
    account: Account,
  ): EmployeeReadModel {
    return new EmployeeReadModel(
      employee.getId(),
      employee.getUserId(),
      user.getFirstName(),
      user.getLastName(),
      user.getEmail(),
      user.getRoleIds(),
      employee.getDepartmentId(),
      department.getName(),
      employee.getPosition(),
      employee.getStatus(),
      account.getIsActive(),
      employee.getCreatedAt(),
      employee.getUpdatedAt(),
    );
  }
}
