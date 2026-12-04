export class EmployeeRoleOptionReadModel {
  public constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly isSuperAdmin: boolean,
  ) {}
}
