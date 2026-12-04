import { jest } from '@jest/globals';
import { CommandBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { AssignRoleToEmployeeHandler } from './assign-role-to-employee.handler';
import { AssignRoleToEmployeeCommand } from './assign-role-to-employee.command';
import { EmployeeNotFoundException } from '../../../domain/exceptions/employee.exceptions';
import {
  type IEmployeesRepository,
  EMPLOYEES_REPOSITORY,
} from '../../../domain/employees.repository';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { Employee } from '../../../domain/employee.aggregate';
import { EmployeeStatus } from '../../../domain/enums/employee-status.enum';
import { AssignRoleCommand } from '../../../../users/application/commands/assign-role/assign-role.command';

const headers = {
  actorId: '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d',
  actorType: 'user' as const,
  actorLabel: 'admin@example.com',
  userIp: '127.0.0.1',
  userAgent: 'jest',
};

const EMPLOYEE_ID = '4e770b20-0ab6-494a-9bfd-e475e07c7a17';
const USER_ID = '1c2e9d5b-2c3a-4d6e-9f8a-0b1c2d3e4f50';
const ROLE_ID = 'b3d7f2a8-7a0e-4f1c-9c1a-4d3f5e6a7b8c';

const makeEmployee = (): Employee =>
  Employee.fromPersistent({
    id: EMPLOYEE_ID,
    userId: USER_ID,
    departmentId: '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d',
    position: null,
    status: EmployeeStatus.WORKING,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

describe('AssignRoleToEmployeeHandler', () => {
  let handler: AssignRoleToEmployeeHandler;
  let employeesRepository: jest.Mocked<Pick<IEmployeesRepository, 'findById'>>;
  let commandBus: jest.Mocked<Pick<CommandBus, 'execute'>>;
  let unitOfWork: jest.Mocked<IUnitOfWork>;

  beforeEach(async () => {
    employeesRepository = {
      findById: jest.fn(),
    } as unknown as jest.Mocked<Pick<IEmployeesRepository, 'findById'>>;

    commandBus = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<Pick<CommandBus, 'execute'>>;

    unitOfWork = {
      run: jest.fn(async (callback: () => Promise<unknown>) => callback()),
    } as unknown as jest.Mocked<IUnitOfWork>;

    const moduleRef = await Test.createTestingModule({
      providers: [
        { provide: EMPLOYEES_REPOSITORY, useValue: employeesRepository },
        { provide: CommandBus, useValue: commandBus },
        { provide: UNIT_OF_WORK, useValue: unitOfWork },
        AssignRoleToEmployeeHandler,
      ],
    }).compile();

    handler = moduleRef.get(AssignRoleToEmployeeHandler);
  });

  it('throws when the employee does not exist', async () => {
    employeesRepository.findById.mockResolvedValue(null);

    await expect(
      handler.execute(
        new AssignRoleToEmployeeCommand(EMPLOYEE_ID, ROLE_ID, headers),
      ),
    ).rejects.toThrow(EmployeeNotFoundException);

    expect(commandBus.execute).not.toHaveBeenCalled();
  });

  it('resolves the employee account and delegates role assignment', async () => {
    employeesRepository.findById.mockResolvedValue(makeEmployee());
    commandBus.execute.mockResolvedValue({ id: USER_ID, roleIds: [ROLE_ID] });

    const result = await handler.execute(
      new AssignRoleToEmployeeCommand(EMPLOYEE_ID, ROLE_ID, headers),
    );

    expect(commandBus.execute).toHaveBeenCalledWith(
      new AssignRoleCommand(USER_ID, ROLE_ID, headers),
    );
    expect(result).toEqual({
      id: EMPLOYEE_ID,
      userId: USER_ID,
      roleIds: [ROLE_ID],
    });
  });
});
