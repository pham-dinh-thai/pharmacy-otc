import { type EmployeeStatus } from '../../domain/enums/employee-status.enum';
import { type EmployeePosition } from '../../domain/enums/employee-position.enum';

export class EmployeeReadModel {
  public constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly firstName: string,
    public readonly lastName: string,
    public readonly email: string,
    public readonly roleIds: string[],
    public readonly departmentId: string,
    public readonly departmentName: string,
    public readonly position: EmployeePosition | null,
    public readonly status: EmployeeStatus,
    public readonly isActive: boolean,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}
}
