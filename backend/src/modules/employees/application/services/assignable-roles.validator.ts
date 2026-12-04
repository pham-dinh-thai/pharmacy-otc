import { Inject, Injectable } from '@nestjs/common';
import {
  RoleDisabledException,
  RoleNotFoundException,
} from '../../../authorization/domain/exceptions/role.exceptions';
import {
  ROLES_REPOSITORY,
  type IRolesRepository,
} from '../../../authorization/domain/roles.repository';

/**
 * Validates role ids before they are attached to a user account.
 *
 * Returns a deduplicated list so callers can persist exactly what was
 * validated. Missing or soft-deleted roles are rejected with the same errors
 * used by the users module.
 */
@Injectable()
export class AssignableRolesValidator {
  public constructor(
    @Inject(ROLES_REPOSITORY)
    private readonly rolesRepository: IRolesRepository,
  ) {}

  public async validate(roleIds: string[]): Promise<string[]> {
    const normalized = [
      ...new Set(roleIds.map((roleId) => roleId.trim()).filter(Boolean)),
    ];

    for (const roleId of normalized) {
      const role = await this.rolesRepository.findById(roleId);

      if (!role) {
        throw new RoleNotFoundException(roleId);
      }

      if (role.isDeleted()) {
        throw new RoleDisabledException();
      }
    }

    return normalized;
  }
}
