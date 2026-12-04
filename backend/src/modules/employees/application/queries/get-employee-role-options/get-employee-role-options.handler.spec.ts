import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import {
  type IRolesRepository,
  ROLES_REPOSITORY,
} from '../../../../authorization/domain/roles.repository';
import { Role } from '../../../../authorization/domain/role.aggregate';
import { GetEmployeeRoleOptionsHandler } from './get-employee-role-options.handler';

const makeRole = (id: string, name: string, isSuperAdmin = false): Role =>
  Role.fromPersistent({
    id,
    name,
    permissions: [],
    isSuperAdmin,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    deletedAt: null,
  });

describe('GetEmployeeRoleOptionsHandler', () => {
  let handler: GetEmployeeRoleOptionsHandler;
  let rolesRepository: jest.Mocked<Pick<IRolesRepository, 'findPage'>>;

  beforeEach(async () => {
    rolesRepository = {
      findPage: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        { provide: ROLES_REPOSITORY, useValue: rolesRepository },
        GetEmployeeRoleOptionsHandler,
      ],
    }).compile();

    handler = moduleRef.get(GetEmployeeRoleOptionsHandler);
  });

  it('returns active roles sorted by Vietnamese name', async () => {
    rolesRepository.findPage.mockResolvedValue({
      items: [
        makeRole('4e770b20-0ab6-494a-9bfd-e475e07c7a17', 'Quản trị viên', true),
        makeRole('1c2e9d5b-2c3a-4d6e-9f8a-0b1c2d3e4f50', 'Dược sĩ'),
      ],
      total: 2,
    });

    const result = await handler.execute();

    expect(rolesRepository.findPage).toHaveBeenCalledWith({
      limit: 100,
      offset: 0,
      deleted: false,
      isSuperAdmin: 'all',
    });
    expect(result.map((role) => role.name)).toEqual([
      'Dược sĩ',
      'Quản trị viên',
    ]);
    expect(result[1].isSuperAdmin).toBe(true);
  });
});
