import { Command } from '@nestjs/cqrs';
import { type ActorHeaders } from '../../../../../shared/types/actor-headers';

export type RemoveRoleFromEmployeeResult = {
  id: string;
  userId: string;
  roleIds: string[];
};

export class RemoveRoleFromEmployeeCommand extends Command<RemoveRoleFromEmployeeResult> {
  public constructor(
    public readonly employeeId: string,
    public readonly roleId: string,
    public readonly headers: ActorHeaders,
  ) {
    super();
  }
}
