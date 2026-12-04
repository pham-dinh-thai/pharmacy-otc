import { Inject } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { EmployeeNotFoundException } from '../../../domain/exceptions/employee.exceptions';
import {
  EMPLOYEES_REPOSITORY,
  type IEmployeesRepository,
} from '../../../domain/employees.repository';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { AssignRoleCommand } from '../../../../users/application/commands/assign-role/assign-role.command';
import {
  AssignRoleToEmployeeCommand,
  type AssignRoleToEmployeeResult,
} from './assign-role-to-employee.command';

/**
 * Employee-centric wrapper around the users module role assignment. Resolving
 * the employee first keeps the HTTP surface aligned with employee management
 * without duplicating role validation or audit rules.
 */
@CommandHandler(AssignRoleToEmployeeCommand)
export class AssignRoleToEmployeeHandler implements ICommandHandler<
  AssignRoleToEmployeeCommand,
  AssignRoleToEmployeeResult
> {
  public constructor(
    @Inject(EMPLOYEES_REPOSITORY)
    private readonly employeesRepository: IEmployeesRepository,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,

    private readonly commandBus: CommandBus,
  ) {}

  public execute(
    command: AssignRoleToEmployeeCommand,
  ): Promise<AssignRoleToEmployeeResult> {
    return this.unitOfWork.run(async () => {
      const employee = await this.employeesRepository.findById(
        command.employeeId,
      );

      if (!employee) {
        throw new EmployeeNotFoundException(command.employeeId);
      }

      const result = await this.commandBus.execute<
        AssignRoleCommand,
        { id: string; roleIds: string[] }
      >(
        new AssignRoleCommand(
          employee.getUserId(),
          command.roleId,
          command.headers,
        ),
      );

      return {
        id: employee.getId(),
        userId: employee.getUserId(),
        roleIds: result.roleIds,
      };
    });
  }
}
