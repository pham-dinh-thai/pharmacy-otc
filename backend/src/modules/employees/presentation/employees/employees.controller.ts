import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AuthGuard } from '../../../../shared/modules/security/auth.guard';
import { PermissionsGuard } from '../../../../shared/modules/security/permissions.guard';
import { RequirePermissions } from '../../../../shared/modules/security/require-permissions.decorator';
import { ActorContext } from '../../../../shared/modules/security/actor-context.decorator';
import { type ActorHeaders } from '../../../../shared/types/actor-headers';
import { EmployeeStatus } from '../../domain/enums/employee-status.enum';
import { EmployeeReadModel } from '../../application/queries/employee.read-model';
import { EmployeePageReadModel } from '../../application/queries/get-employees/employee-page.read-model';
import { EmployeeDepartmentOptionReadModel } from '../../application/queries/get-employee-departments/employee-department-option.read-model';
import { GetEmployeesQuery } from '../../application/queries/get-employees/get-employees.query';
import { GetEmployeeQuery } from '../../application/queries/get-employee/get-employee.query';
import { GetEmployeeDepartmentsQuery } from '../../application/queries/get-employee-departments/get-employee-departments.query';
import { CreateEmployeeCommand } from '../../application/commands/create-employee/create-employee.command';
import { UpdateEmployeeCommand } from '../../application/commands/update-employee/update-employee.command';
import { UpdateEmployeeResponse } from '../../application/commands/update-employee/update-employee.response';
import { UpdateEmployeeStatusCommand } from '../../application/commands/update-employee-status/update-employee-status.command';
import { AssignRoleToEmployeeCommand } from '../../application/commands/assign-role-to-employee/assign-role-to-employee.command';
import { RemoveRoleFromEmployeeCommand } from '../../application/commands/remove-role-from-employee/remove-role-from-employee.command';
import { GetEmployeeRoleOptionsQuery } from '../../application/queries/get-employee-role-options/get-employee-role-options.query';
import { EmployeeRoleOptionReadModel } from '../../application/queries/get-employee-role-options/employee-role-option.read-model';
import { GetActorPermissionsQuery } from '../../../authorization/application/queries/get-actor-permissions/get-actor-permissions.query';
import { GetActorPermissionsReadModel } from '../../../authorization/application/queries/get-actor-permissions/get-actor-permissions.read-model';
import { permissionMatches } from '../../../authorization/domain/permission/permission-catalog';
import { CreateEmployeeRequest } from './requests/create-employee.request';
import { UpdateEmployeeRequest } from './requests/update-employee.request';
import { UpdateEmployeeStatusRequest } from './requests/update-employee-status.request';
import { AssignRoleToEmployeeRequest } from './requests/assign-role-to-employee.request';
import { ListEmployeesRequest } from './requests/list-employees.request';

@Controller('employees')
@UseGuards(AuthGuard, PermissionsGuard)
export class EmployeesController {
  private readonly logger = new Logger(EmployeesController.name);

  public constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get('departments')
  @RequirePermissions(['employees:read', 'employees:create'])
  public findDepartments(): Promise<EmployeeDepartmentOptionReadModel[]> {
    return this.queryBus.execute(new GetEmployeeDepartmentsQuery());
  }

  @Get()
  @RequirePermissions(['employees:read'])
  public findAll(
    @Query() request: ListEmployeesRequest,
  ): Promise<EmployeePageReadModel> {
    return this.queryBus.execute(
      new GetEmployeesQuery({
        page: request.page,
        limit: request.limit,
        search: request.search,
        departmentId: request.departmentId,
        position: request.position,
        status: request.status,
      }),
    );
  }

  @Get('roles')
  @RequirePermissions([
    'employees:read',
    'employees:create',
    'employees:update',
  ])
  public findRoleOptions(): Promise<EmployeeRoleOptionReadModel[]> {
    return this.queryBus.execute(new GetEmployeeRoleOptionsQuery());
  }

  @Get(':id')
  @RequirePermissions(['employees:read'])
  public findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<EmployeeReadModel> {
    return this.queryBus.execute(new GetEmployeeQuery(id));
  }

  @Post()
  @RequirePermissions(['employees:create'])
  public async create(
    @Body() request: CreateEmployeeRequest,
    @ActorContext() headers: ActorHeaders,
  ): Promise<{ id: string }> {
    const roleIds = request.roleIds ?? [];

    if (roleIds.length > 0) {
      await this.assertCanAssignRoles(headers);
    }

    const response = await this.commandBus.execute(
      new CreateEmployeeCommand(
        request.firstName,
        request.lastName,
        request.email,
        request.password,
        request.departmentId,
        request.position ?? null,
        roleIds,
        headers,
      ),
    );

    this.logger.log('Employee created');

    return response;
  }

  @Patch(':id')
  @RequirePermissions(['employees:update'])
  public update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() request: UpdateEmployeeRequest,
    @ActorContext() headers: ActorHeaders,
  ): Promise<UpdateEmployeeResponse> {
    const response = this.commandBus.execute(
      new UpdateEmployeeCommand(
        id,
        request.departmentId,
        request.position,
        request.status,
        headers,
      ),
    );

    this.logger.log(`Employee ${id} updated`);

    return response;
  }

  @Patch(':id/status')
  @RequirePermissions(['employees:update'])
  public async updateStatus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() request: UpdateEmployeeStatusRequest,
    @ActorContext() headers: ActorHeaders,
  ): Promise<{ id: string; status: EmployeeStatus }> {
    const response = await this.commandBus.execute(
      new UpdateEmployeeStatusCommand(id, request.status, headers),
    );

    this.logger.log(`Employee ${id} status changed to ${request.status}`);

    return response;
  }

  @Post(':id/roles')
  @RequirePermissions(['users:update'])
  public assignRole(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() request: AssignRoleToEmployeeRequest,
    @ActorContext() headers: ActorHeaders,
  ): Promise<{ id: string; userId: string; roleIds: string[] }> {
    const response = this.commandBus.execute(
      new AssignRoleToEmployeeCommand(id, request.roleId, headers),
    );

    this.logger.log(`Role ${request.roleId} assigned to employee ${id}`);

    return response;
  }

  @Delete(':id/roles/:roleId')
  @RequirePermissions(['users:update'])
  public removeRole(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('roleId', new ParseUUIDPipe({ version: '4' })) roleId: string,
    @ActorContext() headers: ActorHeaders,
  ): Promise<{ id: string; userId: string; roleIds: string[] }> {
    const response = this.commandBus.execute(
      new RemoveRoleFromEmployeeCommand(id, roleId, headers),
    );

    this.logger.log(`Role ${roleId} removed from employee ${id}`);

    return response;
  }

  @Delete(':id')
  @RequirePermissions(['employees:delete'])
  public resign(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @ActorContext() headers: ActorHeaders,
  ): Promise<{ id: string; status: EmployeeStatus }> {
    const response = this.commandBus.execute(
      new UpdateEmployeeStatusCommand(id, EmployeeStatus.RESIGNED, headers),
    );

    this.logger.log(`Employee ${id} resigned`);

    return response;
  }

  /**
   * Creating an employee also creates its login account. Initial roles are an
   * authorization concern, so they require `users:update` in addition to
   * `employees:create` instead of trusting the caller's employee permission.
   */
  private async assertCanAssignRoles(headers: ActorHeaders): Promise<void> {
    const actor = await this.queryBus.execute<
      GetActorPermissionsQuery,
      GetActorPermissionsReadModel
    >(new GetActorPermissionsQuery(headers.actorId));

    const allowed =
      actor.isSuperAdmin ||
      actor.permissions.some((permission) =>
        permissionMatches(permission, 'users', 'update'),
      );

    if (!allowed) {
      throw new ForbiddenException(
        'Insufficient permissions to assign roles to an employee',
      );
    }
  }
}
