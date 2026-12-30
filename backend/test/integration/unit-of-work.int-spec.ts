import { MikroORM, RequestContext } from '@mikro-orm/postgresql';
import { MikroUnitOfWork } from '../../src/shared/modules/unit-of-work/mikro-unit-of-work';
import { createTestOrm, resetDatabase } from './db';

describe('MikroUnitOfWork (integration)', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await createTestOrm();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  beforeEach(async () => {
    await resetDatabase(orm);
  });

  it('rolls back when the transaction throws', async () => {
    await expect(
      RequestContext.create(orm.em, async () => {
        const uow = new MikroUnitOfWork(orm.em);

        return uow.run(async () => {
          await orm.em.execute(
            `insert into products (id, name, unit_price, created_at, updated_at)
             values (?, ?, ?, now(), now())`,
            ['11111111-1111-4111-8111-111111111111', 'Test product', '10000'],
          );

          throw new Error('boom');
        });
      }),
    ).rejects.toThrow('boom');

    const rows = await orm.em
      .fork()
      .execute<{ id: string }[]>(`select id from products`);

    expect(rows).toHaveLength(0);
  });

  it('commits when the transaction succeeds', async () => {
    await RequestContext.create(orm.em, async () => {
      const uow = new MikroUnitOfWork(orm.em);

      await uow.run(async () => {
        await orm.em.execute(
          `insert into products (id, name, unit_price, created_at, updated_at)
           values (?, ?, ?, now(), now())`,
          [
            '22222222-2222-4222-8222-222222222222',
            'Committed product',
            '10000',
          ],
        );
      });
    });

    const rows = await orm.em
      .fork()
      .execute<{ id: string }[]>(`select id from products`);

    expect(rows).toHaveLength(1);
  });

  it('rolls back every write in the transaction', async () => {
    await expect(
      RequestContext.create(orm.em, async () => {
        const uow = new MikroUnitOfWork(orm.em);

        return uow.run(async () => {
          await orm.em.execute(
            `insert into products (id, name, unit_price, created_at, updated_at)
             values (?, ?, ?, now(), now())`,
            [
              '33333333-3333-4333-8333-333333333333',
              'Rollback parent',
              '10000',
            ],
          );
          await orm.em.execute(
            `insert into batches (id, lot_number, product_id, quantity, unit_cost, status, expires_at, created_by, created_at, updated_at)
             values (?, ?, ?, ?, ?, ?, current_date + 30, ?, now(), now())`,
            [
              '44444444-4444-4444-8444-444444444444',
              'LOT-ROLLBACK',
              '33333333-3333-4333-8333-333333333333',
              10,
              '5000',
              'active',
              '55555555-5555-4555-8555-555555555555',
            ],
          );

          throw new Error('boom');
        });
      }),
    ).rejects.toThrow('boom');

    const products = await orm.em
      .fork()
      .execute<{ id: string }[]>(`select id from products`);
    const batches = await orm.em
      .fork()
      .execute<{ id: string }[]>(`select id from batches`);

    expect(products).toHaveLength(0);
    expect(batches).toHaveLength(0);
  });

  it('joins the active transaction for nested runs without savepoints or extra forks', async () => {
    await RequestContext.create(orm.em, async () => {
      const uow = new MikroUnitOfWork(orm.em);

      await uow.run(async () => {
        const outerTx = orm.em.getTransactionContext();
        expect(outerTx).toBeDefined();

        await uow.run(async () => {
          expect(orm.em.getTransactionContext()).toBe(outerTx);

          await uow.run(async () => {
            expect(orm.em.getTransactionContext()).toBe(outerTx);
            await orm.em.execute(
              `insert into products (id, name, unit_price, created_at, updated_at)
               values (?, ?, ?, now(), now())`,
              [
                '66666666-6666-4666-8666-666666666666',
                'Nested commit',
                '10000',
              ],
            );
          });
        });
      });
    });

    const rows = await orm.em
      .fork()
      .execute<{ id: string }[]>(`select id from products`);

    expect(rows).toHaveLength(1);
  });

  it('rolls back outer writes when a nested UoW callback fails and is not swallowed', async () => {
    await expect(
      RequestContext.create(orm.em, async () => {
        const uow = new MikroUnitOfWork(orm.em);

        return uow.run(async () => {
          await orm.em.execute(
            `insert into products (id, name, unit_price, created_at, updated_at)
             values (?, ?, ?, now(), now())`,
            ['77777777-7777-4777-8777-777777777777', 'Outer insert', '10000'],
          );

          await uow.run(async () => {
            throw new Error('inner failure');
          });
        });
      }),
    ).rejects.toThrow('inner failure');

    const rows = await orm.em
      .fork()
      .execute<{ id: string }[]>(`select id from products`);

    expect(rows).toHaveLength(0);
  });
});
