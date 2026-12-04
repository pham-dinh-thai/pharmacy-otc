import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  ROLES_REPOSITORY,
  type IRolesRepository,
} from '../../../../authorization/domain/roles.repository';
import { EmployeeRoleOptionReadModel } from './employee-role-option.read-model';
import { GetEmployeeRoleOptionsQuery } from './get-employee-role-options.query';

@QueryHandler(GetEmployeeRoleOptionsQuery)
export class GetEmployeeRoleOptionsHandler implements IQueryHandler<
  GetEmployeeRoleOptionsQuery,
  EmployeeRoleOptionReadModel[]
> {
  public constructor(
    @Inject(ROLES_REPOSITORY)
    private readonly rolesRepository: IRolesRepository,
  ) {}

  public async execute(): Promise<EmployeeRoleOptionReadModel[]> {
    const { items } = await this.rolesRepository.findPage({
      limit: 100,
      offset: 0,
      deleted: false,
      isSuperAdmin: 'all',
    });

    return items
      .map(
        (role) =>
          new EmployeeRoleOptionReadModel(
            role.getId(),
            role.getName(),
            role.getIsSuperAdmin(),
          ),
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }
}
