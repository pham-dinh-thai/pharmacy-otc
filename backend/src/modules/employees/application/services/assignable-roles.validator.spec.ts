import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { AssignableRolesValidator } from './assignable-roles.validator';
import {
  RoleDisabledException,
  RoleNotFoundException,
} from '../../../authorization/domain/exceptions/role.exceptions';
import {
  type IRolesRepository,
  ROLES_REPOSITORY,
} from '../../../authorization/domain/roles.repository';
import { Role } from '../../../authorization/domain/role.aggregate';

const ROLE_ID = '4e770b20-0ab6-494a-9bfd-e475e07c7a17';
const OTHER_ROLE_ID = '1c2e9d5b-2c3a-4d6e-9f8a-0b1c2d3e4f50';

const makeRole = (deleted = false): Role =>
  Role.fromPersistent({
    id: ROLE_ID,
    name: 'Dược sĩ',
    permissions: [],
    isSuperAdmin: false,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    deletedAt: deleted ? new Date('2026-01-02T00:00:00Z') : null,
  });

describe('AssignableRolesValidator', () => {
  let validator: AssignableRolesValidator;
  let rolesRepository: jest.Mocked<Pick<IRolesRepository, 'findById'>>;

  beforeEach(async () => {
    rolesRepository = {
      findById: jest.fn(),
    } as unknown as jest.Mocked<Pick<IRolesRepository, 'findById'>>;

    const moduleRef = await Test.createTestingModule({
      providers: [
        { provide: ROLES_REPOSITORY, useValue: rolesRepository },
        AssignableRolesValidator,
      ],
    }).compile();

    validator = moduleRef.get(AssignableRolesValidator);
  });

  it('returns a trimmed, deduplicated list of active roles', async () => {
    rolesRepository.findById.mockResolvedValue(makeRole());

    const result = await validator.validate([ROLE_ID, ` ${ROLE_ID} `]);

    expect(result).toEqual([ROLE_ID]);
    expect(rolesRepository.findById).toHaveBeenCalledTimes(1);
  });

  it('rejects a role that does not exist', async () => {
    rolesRepository.findById.mockResolvedValue(null);

    await expect(validator.validate([OTHER_ROLE_ID])).rejects.toThrow(
      RoleNotFoundException,
    );
  });

  it('rejects a soft-deleted role', async () => {
    rolesRepository.findById.mockResolvedValue(makeRole(true));

    await expect(validator.validate([ROLE_ID])).rejects.toThrow(
      RoleDisabledException,
    );
  });
});
