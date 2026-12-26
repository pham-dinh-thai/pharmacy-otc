import { MikroORM } from '@mikro-orm/postgresql';
import { MikroInventoriesRepository } from '../../../src/modules/inventories/infrastructure/repositories/mikro-inventories.repository';
import { todayInInventoryZone } from '../../../src/modules/inventories/domain/batch/batch-expiry';
import { createTestOrm, resetDatabase } from '../db';

const PRODUCT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function dateOffset(days: number): string {
  const [y, m, d] = todayInInventoryZone().split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

describe('MikroInventoriesRepository.syncBatchStatuses (integration)', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await createTestOrm();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  beforeEach(async () => {
    await resetDatabase(orm);

    const conn = orm.em.getConnection();
    await conn.execute(
      `insert into products (id, name, sku, unit_price, created_at, updated_at, deleted_at)
       values (?, ?, ?, ?, now(), now(), null)`,
      [PRODUCT_ID, 'Vitamin C', 'SKU-1', '10000'],
    );
  });

  it('syncs out/expired/active statuses by quantity and expiry date', async () => {
    const conn = orm.em.getConnection();

    await conn.execute(
      `insert into batches (id, lot_number, product_id, quantity, unit_cost, status, expires_at, created_by, created_at, updated_at)
       values
       (?, 'LOT-OUT', ?, 0, 1000, 'active', ?::date, ?, now(), now()),
       (?, 'LOT-EXPIRED', ?, 5, 1000, 'active', ?::date, ?, now(), now()),
       (?, 'LOT-ACTIVE', ?, 5, 1000, 'expired', ?::date, ?, now(), now())`,
      [
        '11111111-1111-4111-8111-111111111111',
        PRODUCT_ID,
        dateOffset(10),
        USER_ID,
        '22222222-2222-4222-8222-222222222222',
        PRODUCT_ID,
        dateOffset(-1),
        USER_ID,
        '33333333-3333-4333-8333-333333333333',
        PRODUCT_ID,
        dateOffset(0),
        USER_ID,
      ],
    );

    await new MikroInventoriesRepository(orm.em.fork()).syncBatchStatuses();

    const rows = await orm.em
      .fork()
      .execute<Array<{ id: string; status: string }>>(
        `select id, status from batches order by lot_number asc`,
      );

    expect(rows).toEqual([
      { id: '33333333-3333-4333-8333-333333333333', status: 'active' },
      { id: '22222222-2222-4222-8222-222222222222', status: 'expired' },
      { id: '11111111-1111-4111-8111-111111111111', status: 'out' },
    ]);
  });
});
