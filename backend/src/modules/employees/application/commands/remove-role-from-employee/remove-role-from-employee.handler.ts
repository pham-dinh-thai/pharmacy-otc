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
import { RemoveRoleCommand } from '../../../../users/application/commands/remove-role/remove-role.command';
import {
  RemoveRoleFromEmployeeCommand,
  type RemoveRoleFromEmployeeResult,
} from './remove-role-from-employee.command';

@CommandHandler(RemoveRoleFromEmployeeCommand)
export class RemoveRoleFromEmployeeHandler implements ICommandHandler<
  RemoveRoleFromEmployeeCommand,
  RemoveRoleFromEmployeeResult
> {
  public constructor(
    @Inject(EMPLOYEES_REPOSITORY)
    private readonly employeesRepository: IEmployeesRepository,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,

    private readonly commandBus: CommandBus,
  ) {}

  public execute(
    command: RemoveRoleFromEmployeeCommand,
  ): Promise<RemoveRoleFromEmployeeResult> {
    return this.unitOfWork.run(async () => {
      const employee = await this.employeesRepository.findById(
        command.employeeId,
      );

      if (!employee) {
        throw new EmployeeNotFoundException(command.employeeId);
      }

      const result = await this.commandBus.execute<
        RemoveRoleCommand,
        { id: string; roleIds: string[] }
      >(
        new RemoveRoleCommand(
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
