import { describe, expect, it, jest } from '@jest/globals';
import { CommandBus } from '@nestjs/cqrs';
import { systemActorHeaders } from '../../../../../shared/types/actor-headers';
import type { IUnitOfWork } from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { RecordAuditLogCommand } from '../../../../audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { Customer } from '../../../domain/customer.aggregate';
import { CustomerGender } from '../../../domain/enums/customer-gender.enum';
import type { ICustomersRepository } from '../../../domain/customers.repository';
import { CustomerAlreadyDeletedException } from '../../../domain/exceptions/customer.exceptions';
import { ReplaceMyContactsCommand } from './replace-my-contacts.command';
import { ReplaceMyContactsHandler } from './replace-my-contacts.handler';

const USER_ID = '9f7a1c3e-2b4d-4a61-8f0e-1c2d3e4f5a6b';

const headers = systemActorHeaders();

const existingCustomer = () =>
  Customer.create({
    userId: USER_ID,
    gender: CustomerGender.FEMALE,
    phones: [{ phone: '0901111111', isPrimary: true }],
    addresses: [{ address: '1 Nguyễn Huệ', isDefault: true }],
  });

const setup = (existing: Customer | null = existingCustomer()) => {
  const findByUserId = jest
    .fn<ICustomersRepository['findByUserId']>()
    .mockResolvedValue(existing);
  const create = jest.fn<ICustomersRepository['create']>((customer) =>
    Promise.resolve(customer),
  );
  const update = jest.fn<ICustomersRepository['update']>((customer) =>
    Promise.resolve(customer),
  );
  const execute = jest.fn<CommandBus['execute']>().mockResolvedValue({
    id: 'audit-id',
  });
  const run = jest.fn<IUnitOfWork['run']>((work) => work());

  const handler = new ReplaceMyContactsHandler(
    { findByUserId, create, update } as unknown as ICustomersRepository,
    { execute } as unknown as CommandBus,
    { run } as unknown as IUnitOfWork,
  );

  return { handler, findByUserId, create, update, execute, run };
};

describe('ReplaceMyContactsHandler', () => {
  it('replaces all phones and addresses while keeping the profile', async () => {
    const existing = existingCustomer();
    const { handler, create, update, execute } = setup(existing);

    const result = await handler.execute(
      new ReplaceMyContactsCommand(
        USER_ID,
        [
          { phone: '0902222222', isPrimary: false },
          { phone: '0903333333', isPrimary: true },
        ],
        [
          { address: '2 Lê Lợi', isDefault: true },
          { address: '3 Trần Hưng Đạo', isDefault: false },
        ],
        headers,
      ),
    );

    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
    expect(result.id).toBe(existing.getId());
    expect(existing.getGender()).toBe(CustomerGender.FEMALE);
    expect(existing.getPhones().map((item) => item.getPhone())).toEqual([
      '0902222222',
      '0903333333',
    ]);
    expect(existing.getPhones().map((item) => item.getIsPrimary())).toEqual([
      false,
      true,
    ]);
    expect(existing.getAddresses().map((item) => item.getAddress())).toEqual([
      '2 Lê Lợi',
      '3 Trần Hưng Đạo',
    ]);
    expect(existing.getAddresses().map((item) => item.getIsDefault())).toEqual([
      true,
      false,
    ]);

    const auditCommand = execute.mock.calls[0][0];

    expect(auditCommand).toBeInstanceOf(RecordAuditLogCommand);
    expect((auditCommand as RecordAuditLogCommand).props).toMatchObject({
      actorId: headers.actorId,
      action: 'update',
      entityType: EntityType.CUSTOMERS,
      entityId: existing.getId(),
      before: {
        phones: ['0901111111'],
        addresses: ['1 Nguyễn Huệ'],
      },
      after: {
        phones: ['0902222222', '0903333333'],
        addresses: ['2 Lê Lợi', '3 Trần Hưng Đạo'],
      },
    });
  });

  it('creates a customer record when the user has no profile yet', async () => {
    const { handler, create, update, execute } = setup(null);

    const result = await handler.execute(
      new ReplaceMyContactsCommand(
        USER_ID,
        [{ phone: '0901234567', isPrimary: true }],
        [{ address: '12 Nguyễn Huệ', isDefault: true }],
        headers,
      ),
    );

    expect(create).toHaveBeenCalledTimes(1);
    expect(update).not.toHaveBeenCalled();

    const customer = create.mock.calls[0][0];

    expect(result.id).toBe(customer.getId());
    expect(customer.getUserId()).toBe(USER_ID);
    expect(customer.getPhones().map((item) => item.getPhone())).toEqual([
      '0901234567',
    ]);
    expect(customer.getAddresses().map((item) => item.getAddress())).toEqual([
      '12 Nguyễn Huệ',
    ]);

    const auditCommand = execute.mock.calls[0][0];

    expect((auditCommand as RecordAuditLogCommand).props).toMatchObject({
      action: 'create',
      before: null,
      after: {
        phones: ['0901234567'],
        addresses: ['12 Nguyễn Huệ'],
      },
    });
  });

  it('rejects a deleted customer', async () => {
    const existing = existingCustomer();
    existing.softDelete();
    const { handler, update } = setup(existing);

    await expect(
      handler.execute(
        new ReplaceMyContactsCommand(
          USER_ID,
          [{ phone: '0909999999', isPrimary: true }],
          [{ address: '4 Pasteur', isDefault: true }],
          headers,
        ),
      ),
    ).rejects.toThrow(CustomerAlreadyDeletedException);
    expect(update).not.toHaveBeenCalled();
  });
});
