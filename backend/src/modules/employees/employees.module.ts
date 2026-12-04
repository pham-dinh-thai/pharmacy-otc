import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SecurityModule } from '../../shared/modules/security/security.module';
import { UsersModule } from '../users/users.module';
import { AuthenticationModule } from '../authentication/authentication.module';
import { DepartmentsModule } from '../departments/departments.module';
import { AuthorizationModule } from '../authorization/authorization.module';
import { EMPLOYEES_REPOSITORY } from './domain/employees.repository';
import { MikroEmployeesRepository } from './infrastructure/repositories/mikro-employees.repository';
import { MikroEmployee } from './infrastructure/entities/mikro-employee.entity';
import { EmployeesController } from './presentation/employees/employees.controller';
import { AssignableDepartmentValidator } from './application/services/assignable-department.validator';
import { AssignableRolesValidator } from './application/services/assignable-roles.validator';
import { EmployeeStatusTransitionService } from './application/services/employee-status-transition.service';
import { EmployeeReadModelFactory } from './application/queries/employee-read-model.factory';
import { CreateEmployeeHandler } from './application/commands/create-employee/create-employee.handler';
import { AssignRoleToEmployeeHandler } from './application/commands/assign-role-to-employee/assign-role-to-employee.handler';
import { RemoveRoleFromEmployeeHandler } from './application/commands/remove-role-from-employee/remove-role-from-employee.handler';
import { UpdateEmployeeHandler } from './application/commands/update-employee/update-employee.handler';
import { UpdateEmployeeStatusHandler } from './application/commands/update-employee-status/update-employee-status.handler';
import { GetEmployeesHandler } from './application/queries/get-employees/get-employees.handler';
import { GetEmployeeHandler } from './application/queries/get-employee/get-employee.handler';
import { GetEmployeeDepartmentsHandler } from './application/queries/get-employee-departments/get-employee-departments.handler';
import { GetEmployeeRoleOptionsHandler } from './application/queries/get-employee-role-options/get-employee-role-options.handler';
import { GetEmploymentStatusHandler } from './application/queries/get-employment-status/get-employment-status.handler';

@Module({
  controllers: [EmployeesController],
  imports: [
    MikroOrmModule.forFeature([MikroEmployee]),
    SecurityModule,
    UsersModule,
    AuthenticationModule,
    DepartmentsModule,
    AuthorizationModule,
  ],
  providers: [
    { provide: EMPLOYEES_REPOSITORY, useClass: MikroEmployeesRepository },
    AssignableDepartmentValidator,
    AssignableRolesValidator,
    EmployeeStatusTransitionService,
    EmployeeReadModelFactory,
    CreateEmployeeHandler,
    AssignRoleToEmployeeHandler,
    RemoveRoleFromEmployeeHandler,
    UpdateEmployeeHandler,
    UpdateEmployeeStatusHandler,
    GetEmployeesHandler,
    GetEmployeeHandler,
    GetEmployeeDepartmentsHandler,
    GetEmployeeRoleOptionsHandler,
    GetEmploymentStatusHandler,
  ],
  exports: [EMPLOYEES_REPOSITORY],
})
export class EmployeesModule {}
