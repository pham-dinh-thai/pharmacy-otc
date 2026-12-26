import { MikroORM } from '@mikro-orm/postgresql';
import { createTestOrm, resetDatabase } from '../db';
import { MikroInventoriesRepository } from '../../../src/modules/inventories/infrastructure/repositories/mikro-inventories.repository';

describe('MikroInventoriesRepository.findAlerts (integration)', () => {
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

  it('returns low-stock and expiring batches from real DB', async () => {
    const repo = new MikroInventoriesRepository(orm.em.fork());
    const conn = orm.em.getConnection();

    // Product thấp tồn + lô cận hạn: phải xuất hiện ở cả 2 cảnh báo.
    await conn.execute(
      `insert into products (id, name, sku, unit_price, created_at, updated_at, deleted_at)
       values (?, ?, ?, ?, now(), now(), null)`,
      ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Vitamin C', 'SKU-LOW', '10000'],
    );
    await conn.execute(
      `insert into batches (id, lot_number, product_id, quantity, unit_cost, status, expires_at, created_by, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, current_date + 2, ?, now(), now())`,
      [
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        'LOT-LOW',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        2,
        '5000',
        'active',
        'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      ],
    );

    // Product tồn cao + hạn xa: không được cảnh báo.
    await conn.execute(
      `insert into products (id, name, sku, unit_price, created_at, updated_at, deleted_at)
       values (?, ?, ?, ?, now(), now(), null)`,
      ['dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Omega 3', 'SKU-HIGH', '20000'],
    );
    await conn.execute(
      `insert into batches (id, lot_number, product_id, quantity, unit_cost, status, expires_at, created_by, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, current_date + 60, ?, now(), now())`,
      [
        'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        'LOT-HIGH',
        'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        50,
        '9000',
        'active',
        'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      ],
    );

    // Product đã xoá mềm: không được xuất hiện dù tồn thấp/cận hạn.
    await conn.execute(
      `insert into products (id, name, sku, unit_price, created_at, updated_at, deleted_at)
       values (?, ?, ?, ?, now(), now(), now())`,
      [
        'ffffffff-ffff-4fff-8fff-ffffffffffff',
        'Deleted Product',
        'SKU-DEL',
        '15000',
      ],
    );
    await conn.execute(
      `insert into batches (id, lot_number, product_id, quantity, unit_cost, status, expires_at, created_by, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, current_date + 1, ?, now(), now())`,
      [
        '99999999-9999-4999-8999-999999999999',
        'LOT-DEL',
        'ffffffff-ffff-4fff-8fff-ffffffffffff',
        1,
        '7000',
        'active',
        'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      ],
    );

    // Lô quantity = 0: không tính vào tồn và không tính cận hạn.
    await conn.execute(
      `insert into products (id, name, sku, unit_price, created_at, updated_at, deleted_at)
       values (?, ?, ?, ?, now(), now(), null)`,
      [
        '12121212-1212-4121-8121-121212121212',
        'Empty Batch Product',
        'SKU-ZERO',
        '12000',
      ],
    );
    await conn.execute(
      `insert into batches (id, lot_number, product_id, quantity, unit_cost, status, expires_at, created_by, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, current_date + 1, ?, now(), now())`,
      [
        '13131313-1313-4131-8131-131313131313',
        'LOT-ZERO',
        '12121212-1212-4121-8121-121212121212',
        0,
        '6000',
        'out',
        'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      ],
    );

    const alerts = await repo.findAlerts({ threshold: 5, days: 7, limit: 20 });

    expect(alerts.lowStock).toHaveLength(2);
    expect(alerts.lowStock[0]).toEqual({
      productId: '12121212-1212-4121-8121-121212121212',
      productName: 'Empty Batch Product',
      productSku: 'SKU-ZERO',
      totalQuantity: 0,
      batchCount: 0,
      nearestExpiry: null,
    });
    expect(alerts.lowStock[1]).toMatchObject({
      productId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      productName: 'Vitamin C',
      productSku: 'SKU-LOW',
      totalQuantity: 2,
      batchCount: 1,
    });
    expect(alerts.lowStock[1].nearestExpiry).toBeInstanceOf(Date);

    expect(alerts.expiringBatches).toHaveLength(1);
    expect(alerts.expiringBatches[0]).toMatchObject({
      batchId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      productId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      productName: 'Vitamin C',
      productSku: 'SKU-LOW',
      lotNumber: 'LOT-LOW',
      quantity: 2,
      daysRemaining: 2,
    });
    expect(alerts.expiringBatches[0].expiresAt).toBeInstanceOf(Date);

    expect(alerts.lowStock.map((item) => item.productId)).not.toContain(
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    );
    expect(alerts.lowStock.map((item) => item.productId)).not.toContain(
      'ffffffff-ffff-4fff-8fff-ffffffffffff',
    );
    expect(alerts.expiringBatches.map((item) => item.batchId)).not.toContain(
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    );
    expect(alerts.expiringBatches.map((item) => item.batchId)).not.toContain(
      '99999999-9999-4999-8999-999999999999',
    );
    expect(alerts.expiringBatches.map((item) => item.batchId)).not.toContain(
      '13131313-1313-4131-8131-131313131313',
    );
  });
});
