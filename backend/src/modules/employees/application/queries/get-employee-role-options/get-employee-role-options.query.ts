import { Query } from '@nestjs/cqrs';
import { type EmployeeRoleOptionReadModel } from './employee-role-option.read-model';

export class GetEmployeeRoleOptionsQuery extends Query<
  EmployeeRoleOptionReadModel[]
> {}
