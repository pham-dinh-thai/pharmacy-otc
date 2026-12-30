import { MikroORM } from '@mikro-orm/postgresql';
import { MikroInventoriesRepository } from '../../../src/modules/inventories/infrastructure/repositories/mikro-inventories.repository';
import { todayInInventoryZone } from '../../../src/modules/inventories/domain/batch/batch-expiry';
import { BatchStatus } from '../../../src/modules/inventories/domain/batch/batch-status.enum';
import { createTestOrm, resetDatabase } from '../db';

const PRODUCT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const STALE_ACTIVE_EXPIRED = '11111111-1111-4111-8111-111111111111';
const STALE_ACTIVE_OUT = '22222222-2222-4222-8222-222222222222';
const STALE_EXPIRED_VALID = '33333333-3333-4333-8333-333333333333';

function dateOffset(days: number): string {
  const [y, m, d] = todayInInventoryZone().split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

describe('MikroInventoriesRepository read-side batch status (integration)', () => {
  let orm: MikroORM;
  let repo: MikroInventoriesRepository;

  beforeAll(async () => {
    orm = await createTestOrm();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  beforeEach(async () => {
    await resetDatabase(orm);
    repo = new MikroInventoriesRepository(orm.em.fork());

    const conn = orm.em.getConnection();
    await conn.execute(
      `insert into products (id, name, sku, unit_price, created_at, updated_at, deleted_at)
       values (?, ?, ?, ?, now(), now(), null)`,
      [PRODUCT_ID, 'Vitamin C', 'SKU-1', '10000'],
    );

    // Cột `status` cố tình lệch so với số lượng/hạn dùng để chứng minh đọc không phụ thuộc sweep.
    await conn.execute(
      `insert into batches (id, lot_number, product_id, quantity, unit_cost, status, expires_at, created_by, created_at, updated_at)
       values
       (?, 'LOT-EXPIRED', ?, 5, 1000, 'active', ?::date, ?, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
       (?, 'LOT-OUT', ?, 0, 1000, 'active', ?::date, ?, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
       (?, 'LOT-VALID', ?, 7, 1000, 'expired', ?::date, ?, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`,
      [
        STALE_ACTIVE_EXPIRED,
        PRODUCT_ID,
        dateOffset(-1),
        USER_ID,
        STALE_ACTIVE_OUT,
        PRODUCT_ID,
        dateOffset(10),
        USER_ID,
        STALE_EXPIRED_VALID,
        PRODUCT_ID,
        dateOffset(0),
        USER_ID,
      ],
    );
  });

  it('filters and maps effective status without issuing UPDATE on GET', async () => {
    const expiredPage = await repo.findBatchesPage({
      status: BatchStatus.EXPIRED,
    });
    expect(expiredPage.total).toBe(1);
    expect(expiredPage.items[0].getId()).toBe(STALE_ACTIVE_EXPIRED);
    expect(expiredPage.items[0].getStatus()).toBe(BatchStatus.EXPIRED);

    const outPage = await repo.findBatchesPage({ status: BatchStatus.OUT });
    expect(outPage.total).toBe(1);
    expect(outPage.items[0].getId()).toBe(STALE_ACTIVE_OUT);
    expect(outPage.items[0].getStatus()).toBe(BatchStatus.OUT);

    const activePage = await repo.findBatchesPage({
      status: BatchStatus.ACTIVE,
    });
    expect(activePage.total).toBe(1);
    expect(activePage.items[0].getId()).toBe(STALE_EXPIRED_VALID);
    expect(activePage.items[0].getStatus()).toBe(BatchStatus.ACTIVE);

    const detail = await repo.findBatchById(STALE_ACTIVE_EXPIRED);
    expect(detail?.getStatus()).toBe(BatchStatus.EXPIRED);

    const dbRows = await orm.em
      .fork()
      .execute<Array<{ id: string; status: string; updated_at: Date }>>(
        `select id, status, updated_at from batches order by id asc`,
      );

    expect(dbRows.map((row) => row.status)).toEqual([
      'active',
      'active',
      'expired',
    ]);
    for (const row of dbRows) {
      expect(new Date(row.updated_at).toISOString()).toBe(
        '2026-01-01T00:00:00.000Z',
      );
    }
  });
});
