import { describe, expect, it, jest } from '@jest/globals';
import type { Customer } from '../../../domain/customer.aggregate';
import type {
  CustomerPage,
  FindCustomersOptions,
  ICustomersRepository,
} from '../../../domain/customers.repository';
import { CustomerDetailReadModel } from '../customer-detail.read-model';
import { CustomerReadModelFactory } from '../customer-read-model.factory';
import { GetCustomersHandler } from './get-customers.handler';
import { GetCustomersQuery } from './get-customers.query';

const detail = (id: string): CustomerDetailReadModel =>
  new CustomerDetailReadModel(
    id,
    '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d',
    'Nguyen',
    'Van A',
    'a@example.com',
    null,
    null,
    [],
    [],
    null,
    new Date('2026-01-01T00:00:00Z'),
    new Date('2026-01-01T00:00:00Z'),
  );

const setup = (items: Customer[], total = items.length) => {
  const findPage = jest
    .fn<(options: FindCustomersOptions) => Promise<CustomerPage>>()
    .mockResolvedValue({ items, total });
  const createMany = jest
    .fn<CustomerReadModelFactory['createMany']>()
    .mockImplementation((customers) =>
      Promise.resolve(customers.map((_, index) => detail(`c-${index}`))),
    );
  const repository = { findPage } as unknown as ICustomersRepository;
  const factory = { createMany } as unknown as CustomerReadModelFactory;

  return {
    handler: new GetCustomersHandler(repository, factory),
    findPage,
    createMany,
  };
};

describe('GetCustomersHandler', () => {
  it('maps page items through createMany in a single call', async () => {
    const items = [{} as Customer, {} as Customer];
    const { handler, findPage, createMany } = setup(items, 5);

    const result = await handler.execute(
      new GetCustomersQuery({ page: 2, limit: 2 }),
    );

    expect(findPage).toHaveBeenCalledWith({
      limit: 2,
      offset: 2,
      search: undefined,
      deleted: 'all',
    });
    expect(createMany).toHaveBeenCalledTimes(1);
    expect(createMany).toHaveBeenCalledWith(items);
    expect(result.total).toBe(5);
    expect(result.items).toHaveLength(2);
  });

  it('skips user lookup for an empty page', async () => {
    const { handler, createMany } = setup([], 0);

    const result = await handler.execute(new GetCustomersQuery());

    expect(createMany).toHaveBeenCalledWith([]);
    expect(result.items).toEqual([]);
  });
});
