import { MikroORM, RequestContext } from '@mikro-orm/postgresql';
import type { CommandBus } from '@nestjs/cqrs';
import { ConfirmCheckoutHandler } from '../../../src/modules/checkouts/application/commands/confirm-checkout/confirm-checkout.handler';
import { ConfirmCheckoutCommand } from '../../../src/modules/checkouts/application/commands/confirm-checkout/confirm-checkout.command';
import type { OnlinePaymentRequestStrategyResolver } from '../../../src/modules/checkouts/application/commands/confirm-checkout/strategies/online-payment-request.strategy-resolver';
import { CreateOrderHandler } from '../../../src/modules/orders/application/commands/create-order/create-order.handler';
import { CreateOrderCommand } from '../../../src/modules/orders/application/commands/create-order/create-order.command';
import { MikroOrdersRepository } from '../../../src/modules/orders/infrastructure/repositories/mikro-orders.repository';
import { MikroCheckoutsRepository } from '../../../src/modules/checkouts/infrastructure/repositories/mikro-checkouts.repository';
import { MikroCartsRepository } from '../../../src/modules/carts/infrastructure/repositories/mikro-carts.repository';
import { MikroInventoriesRepository } from '../../../src/modules/inventories/infrastructure/repositories/mikro-inventories.repository';
import { MikroAuditLogsRepository } from '../../../src/modules/audit-logs/infrastructure/repositories/mikro-audit-logs.repository';
import { IssueStockLinesHandler } from '../../../src/modules/inventories/application/commands/issue-stock-lines/issue-stock-lines.handler';
import { IssueStockLinesCommand } from '../../../src/modules/inventories/application/commands/issue-stock-lines/issue-stock-lines.command';
import { ReceiveStockLinesHandler } from '../../../src/modules/inventories/application/commands/receive-stock-lines/receive-stock-lines.handler';
import { ReceiveStockLinesCommand } from '../../../src/modules/inventories/application/commands/receive-stock-lines/receive-stock-lines.command';
import { DeductCartItemsHandler } from '../../../src/modules/carts/application/commands/deduct-cart-items/deduct-cart-items.handler';
import { DeductCartItemsCommand } from '../../../src/modules/carts/application/commands/deduct-cart-items/deduct-cart-items.command';
import { RecordAuditLogHandler } from '../../../src/modules/audit-logs/application/commands/record-audit-log/record-audit-log.handler';
import { RecordAuditLogCommand } from '../../../src/modules/audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { RecordAuditLogsHandler } from '../../../src/modules/audit-logs/application/commands/record-audit-logs/record-audit-logs.handler';
import { RecordAuditLogsCommand } from '../../../src/modules/audit-logs/application/commands/record-audit-logs/record-audit-logs.command';
import { CanNotUpdateCheckoutStatusException } from '../../../src/modules/checkouts/domain/exceptions/checkout.exception';
import { InsufficientStockException } from '../../../src/modules/inventories/domain/exceptions/inventory.exceptions';
import { MikroUnitOfWork } from '../../../src/shared/modules/unit-of-work/mikro-unit-of-work';
import { systemActorHeaders } from '../../../src/shared/types/actor-headers';
import { createTestOrm, resetDatabase } from '../db';

const PRODUCT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PRODUCT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_1 = '11111111-1111-4111-8111-111111111111';
const USER_2 = '22222222-2222-4222-8222-222222222222';
const BATCH_A = 'a1111111-1111-4111-8111-111111111111';
const BATCH_B = 'b2222222-2222-4222-8222-222222222222';
const CHECKOUT_1 = 'c1111111-1111-4111-8111-111111111111';
const CHECKOUT_2 = 'c2222222-2222-4222-8222-222222222222';
const CART_1 = 'd1111111-1111-4111-8111-111111111111';
const CART_2 = 'd2222222-2222-4222-8222-222222222222';

const headersFor = (actorId: string) => ({
  ...systemActorHeaders(),
  actorId,
  actorType: 'user' as const,
  actorLabel: `${actorId}@example.com`,
});

describe('Checkout & stock concurrency (integration)', () => {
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
    for (const [id, email] of [
      [USER_1, 'u1@example.com'],
      [USER_2, 'u2@example.com'],
    ]) {
      await conn.execute(
        `insert into users (id, first_name, last_name, email, role_ids, created_at, updated_at)
         values (?, 'Test', 'User', ?, '{}', now(), now())`,
        [id, email],
      );
    }

    await conn.execute(
      `insert into products (id, name, sku, unit_price, created_at, updated_at, deleted_at)
       values (?, 'Product A', 'SKU-A', 10000, now(), now(), null),
              (?, 'Product B', 'SKU-B', 20000, now(), now(), null)`,
      [PRODUCT_A, PRODUCT_B],
    );
  });

  function createCheckoutRunner() {
    // Mỗi lần execute tạo một MikroORM context riêng như request scope thật.
    const runInRequest = <T>(fn: () => Promise<T>): Promise<T> =>
      RequestContext.create(orm.em, fn);

    const buildStack = () => {
      const em = orm.em;
      const uow = new MikroUnitOfWork(em);
      const inventoriesRepo = new MikroInventoriesRepository(em);
      const ordersRepo = new MikroOrdersRepository(em);
      const checkoutsRepo = new MikroCheckoutsRepository(em);
      const cartsRepo = new MikroCartsRepository(em);
      const auditLogsRepo = new MikroAuditLogsRepository(em);

      let dispatch: (command: object) => Promise<unknown>;
      const bus = {
        execute: <T>(command: object): Promise<T> =>
          dispatch(command) as Promise<T>,
      } as unknown as CommandBus;

      const issueHandler = new IssueStockLinesHandler(
        inventoriesRepo,
        bus,
        uow,
      );
      const receiveStockLinesHandler = new ReceiveStockLinesHandler(
        inventoriesRepo,
        uow,
      );
      const recordAuditLogHandler = new RecordAuditLogHandler(
        auditLogsRepo,
        uow,
      );
      const recordAuditLogsHandler = new RecordAuditLogsHandler(
        auditLogsRepo,
        uow,
      );
      const orderHandler = new CreateOrderHandler(uow, ordersRepo, bus);
      const deductCartItemsHandler = new DeductCartItemsHandler(cartsRepo, uow);

      dispatch = (command: object): Promise<unknown> => {
        if (command instanceof IssueStockLinesCommand) {
          return issueHandler.execute(command);
        }
        if (command instanceof ReceiveStockLinesCommand) {
          return receiveStockLinesHandler.execute(command);
        }
        if (command instanceof RecordAuditLogsCommand) {
          return recordAuditLogsHandler.execute(command);
        }
        if (command instanceof RecordAuditLogCommand) {
          return recordAuditLogHandler.execute(command);
        }
        if (command instanceof CreateOrderCommand) {
          return orderHandler.execute(command);
        }
        if (command instanceof DeductCartItemsCommand) {
          return deductCartItemsHandler.execute(command);
        }
        throw new Error(`Unexpected command: ${command.constructor.name}`);
      };

      const confirmCheckoutHandler = new ConfirmCheckoutHandler(
        uow,
        checkoutsRepo,
        bus,
        {
          resolve: () => {
            throw new Error('Online payment must not run for COD checkouts');
          },
        } as unknown as OnlinePaymentRequestStrategyResolver,
      );

      return {
        confirmCheckout: (command: ConfirmCheckoutCommand) =>
          runInRequest(() => confirmCheckoutHandler.execute(command)),
        issueStockLines: (command: IssueStockLinesCommand) =>
          runInRequest(() => issueHandler.execute(command)),
        receiveStockLines: (command: ReceiveStockLinesCommand) =>
          runInRequest(() => receiveStockLinesHandler.execute(command)),
        uow,
      };
    };

    return buildStack();
  }

  async function seedStock(stockA: number, stockB: number) {
    const conn = orm.em.getConnection();
    await conn.execute(
      `insert into batches (id, lot_number, product_id, quantity, unit_cost, status, expires_at, created_by, created_at, updated_at)
       values
       (?, 'LOT-A', ?, ?, 5000, 'active', current_date + 60, ?, now(), now()),
       (?, 'LOT-B', ?, ?, 5000, 'active', current_date + 60, ?, now(), now())`,
      [BATCH_A, PRODUCT_A, stockA, USER_1, BATCH_B, PRODUCT_B, stockB, USER_1],
    );
  }

  async function seedCheckout(
    checkoutId: string,
    cartId: string,
    userId: string,
    lines: {
      productId: string;
      quantity: number;
      price: number;
      cartQuantity?: number;
    }[],
  ) {
    const conn = orm.em.getConnection();
    await conn.execute(
      `insert into checkouts (id, user_id, shipping_name, shipping_address, shipping_phone, status, payment_method, created_at, updated_at)
       values (?, ?, 'Nguyen Van A', '1 Nguyen Hue', '0901234567', 'pending', 'cod', now(), now())`,
      [checkoutId, userId],
    );
    await conn.execute(
      `insert into carts (id, user_id, guest_token, created_at, updated_at)
       values (?, ?, null, now(), now())`,
      [cartId, userId],
    );

    for (const line of lines) {
      await conn.execute(
        `insert into checkout_lines (id, checkout_id, product_id, product_name, product_sku, unit_price, quantity, created_at, updated_at)
         values (gen_random_uuid(), ?, ?, 'Product', 'SKU', ?, ?, now(), now())`,
        [checkoutId, line.productId, line.price, line.quantity],
      );
      await conn.execute(
        `insert into cart_items (id, cart_id, product_id, quantity, created_at, updated_at)
         values (gen_random_uuid(), ?, ?, ?, now(), now())`,
        [cartId, line.productId, line.cartQuantity ?? line.quantity],
      );
    }
  }

  it('prevents oversell, deadlock and orphan audit/order rows when two checkouts race for the same stock in opposite line order', async () => {
    // A dư tồn, B chỉ đủ cho 1 đơn: nếu bên thua đã xuất A trước khi hết B thì A phải được rollback về 100.
    await seedStock(100, 10);
    await seedCheckout(CHECKOUT_1, CART_1, USER_1, [
      { productId: PRODUCT_A, quantity: 10, price: 10000 },
      { productId: PRODUCT_B, quantity: 8, price: 20000 },
    ]);
    await seedCheckout(CHECKOUT_2, CART_2, USER_2, [
      { productId: PRODUCT_B, quantity: 8, price: 20000 },
      { productId: PRODUCT_A, quantity: 10, price: 10000 },
    ]);

    // Tách stack (EM fork riêng trong RequestContext) cho từng request.
    const results = await Promise.allSettled([
      createCheckoutRunner().confirmCheckout(
        new ConfirmCheckoutCommand(CHECKOUT_1, headersFor(USER_1)),
      ),
      createCheckoutRunner().confirmCheckout(
        new ConfirmCheckoutCommand(CHECKOUT_2, headersFor(USER_2)),
      ),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(InsufficientStockException);

    const db = orm.em.fork().getConnection();
    const [orderCount] = await db.execute<Array<{ count: string }>>(
      `select count(*)::text as count from orders`,
    );
    expect(Number(orderCount.count)).toBe(1);

    const [lineCount] = await db.execute<Array<{ count: string }>>(
      `select count(*)::text as count from order_lines`,
    );
    expect(Number(lineCount.count)).toBe(2);

    // Bên thắng trừ A 100->90, B 10->2; bên thua rollback sạch mọi thay đổi lô.
    const batchRows = await db.execute<Array<{ id: string; quantity: number }>>(
      `select id, quantity from batches order by id asc`,
    );
    expect(batchRows.map((b) => Number(b.quantity))).toEqual([90, 2]);

    // Checkout thua cuộc phải rollback trạng thái về pending.
    const checkoutRows = await db.execute<
      Array<{ id: string; status: string }>
    >(`select id, status from checkouts order by id asc`);
    expect(checkoutRows.map((c) => c.status).sort()).toEqual([
      'confirmed',
      'pending',
    ]);

    // Audit của stock/order/checkout chỉ tồn tại cho giao dịch thành công.
    const auditCounts = await db.execute<
      Array<{ entity_type: string; count: string }>
    >(
      `select entity_type, count(*)::text as count from audit_logs group by entity_type order by entity_type`,
    );
    const byType = Object.fromEntries(
      auditCounts.map((row) => [row.entity_type, Number(row.count)]),
    );
    expect(byType.orders).toBe(1);
    expect(byType.checkouts).toBe(1);
    expect(byType.inventories).toBeGreaterThanOrEqual(1);
    expect(byType.inventories).toBeLessThanOrEqual(2);
  });

  it('serializes concurrent confirms of the same checkout and deducts stock/cart only once', async () => {
    await seedStock(20, 20);
    await seedCheckout(CHECKOUT_1, CART_1, USER_1, [
      { productId: PRODUCT_A, quantity: 6, price: 10000, cartQuantity: 10 },
    ]);

    const results = await Promise.allSettled([
      createCheckoutRunner().confirmCheckout(
        new ConfirmCheckoutCommand(CHECKOUT_1, headersFor(USER_1)),
      ),
      createCheckoutRunner().confirmCheckout(
        new ConfirmCheckoutCommand(CHECKOUT_1, headersFor(USER_1)),
      ),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(
      CanNotUpdateCheckoutStatusException,
    );

    const db = orm.em.fork().getConnection();
    const [batchA] = await db.execute<Array<{ quantity: number }>>(
      `select quantity from batches where id = ?`,
      [BATCH_A],
    );
    expect(Number(batchA.quantity)).toBe(14);

    const [orderCount] = await db.execute<Array<{ count: string }>>(
      `select count(*)::text as count from orders`,
    );
    expect(Number(orderCount.count)).toBe(1);

    const [cartItem] = await db.execute<Array<{ quantity: number }>>(
      `select quantity from cart_items where cart_id = ? and product_id = ?`,
      [CART_1, PRODUCT_A],
    );
    expect(Number(cartItem.quantity)).toBe(4);
  });

  it('handles many parallel multi-line issues without oversell or deadlock', async () => {
    await seedStock(20, 20);

    // 10 request song song, mỗi request xuất 4 sản phẩm A và 4 sản phẩm B theo thứ tự ngẫu nhiên đảo chiều.
    const attempts = Array.from({ length: 10 }, (_, i) => {
      const lines =
        i % 2 === 0
          ? [
              { productId: PRODUCT_A, quantity: 4 },
              { productId: PRODUCT_B, quantity: 4 },
            ]
          : [
              { productId: PRODUCT_B, quantity: 4 },
              { productId: PRODUCT_A, quantity: 4 },
            ];
      return createCheckoutRunner().issueStockLines(
        new IssueStockLinesCommand(lines, headersFor(USER_1)),
      );
    });

    const settled = await Promise.allSettled(attempts);
    const okCount = settled.filter((s) => s.status === 'fulfilled').length;
    // Mỗi đơn lấy 4A + 4B; tối đa 5 đơn (20A, 20B) thành công, các đơn còn lại nhận InsufficientStockException.
    expect(okCount).toBe(5);
    for (const item of settled) {
      if (item.status === 'rejected') {
        expect(item.reason).toBeInstanceOf(InsufficientStockException);
      }
    }

    const db = orm.em.fork().getConnection();
    const rows = await db.execute<Array<{ quantity: number }>>(
      `select quantity from batches order by id asc`,
    );
    expect(rows.map((r) => Number(r.quantity))).toEqual([0, 0]);

    const [auditCount] = await db.execute<Array<{ count: string }>>(
      `select count(*)::text as count from audit_logs where entity_type = 'inventories'`,
    );
    // Mỗi đơn thành công xuất từ 1 batch của A và 1 batch của B -> 2 audit/issue.
    expect(Number(auditCount.count)).toBe(okCount * 2);
  });

  it('keeps receive-stock batch insert idempotent by batchId and rolls back batch updates on failure', async () => {
    await seedStock(5, 5);
    const runner = createCheckoutRunner();

    const newBatchId = '99999999-9999-4999-8999-999999999999';
    const cmd = new ReceiveStockLinesCommand(
      [
        {
          lotNumber: 'LOT-NEW-1',
          productId: PRODUCT_A,
          quantity: 7,
          unitCost: '5000',
          expiresAt: new Date(Date.now() + 30 * 86400_000),
          batchId: newBatchId,
        },
        {
          // Dòng cùng batchId nhưng lotNumber khác: nếu bị insert lại sẽ gây lỗi unique/PK.
          lotNumber: 'LOT-SHOULD-SKIP',
          productId: PRODUCT_B,
          quantity: 99,
          unitCost: '5000',
          expiresAt: new Date(Date.now() + 30 * 86400_000),
          batchId: newBatchId,
        },
      ],
      USER_1,
    );

    const first = await runner.receiveStockLines(cmd);
    const second = await runner.receiveStockLines(cmd);
    expect(first.batchIds).toEqual([newBatchId, newBatchId]);
    expect(second.batchIds).toEqual([newBatchId, newBatchId]);

    const db = orm.em.fork().getConnection();
    const rows = await db.execute<
      Array<{ lot_number: string; quantity: number }>
    >(`select lot_number, quantity from batches where id = ?`, [newBatchId]);
    expect(rows).toHaveLength(1);
    expect(rows[0].lot_number).toBe('LOT-NEW-1');
    expect(Number(rows[0].quantity)).toBe(7);

    // Kiểm chứng saveMany (raw UPDATE unnest) nằm trong transaction của UoW và rollback khi lỗi phía sau.
    await expect(
      RequestContext.create(orm.em, async () => {
        const uow = runner.uow;
        const em = orm.em;
        const repo = new MikroInventoriesRepository(em);
        await uow.run(async () => {
          const inventory = (await repo.findByProductIds([PRODUCT_A]))?.get(
            PRODUCT_A,
          );
          expect(inventory).toBeDefined();
          const target = inventory!.getBatches()[0];
          inventory!.issueStock(target.getId(), 3);
          await repo.saveMany([inventory!]);
          throw new Error('abort after issue');
        });
      }),
    ).rejects.toThrow('abort after issue');

    const [batchAAfter] = await db.execute<Array<{ quantity: number }>>(
      `select quantity from batches where id = ?`,
      [BATCH_A],
    );
    // BATCH_A ban đầu 5, chỉ có lệnh bị rollback vừa rồi cố xuất -> vẫn còn 5.
    expect(Number(batchAAfter.quantity)).toBe(5);
  });
});
