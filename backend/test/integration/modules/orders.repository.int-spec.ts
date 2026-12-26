import { MikroORM } from '@mikro-orm/postgresql';
import { ConflictException } from '@nestjs/common';
import { MikroOrdersRepository } from '../../../src/modules/orders/infrastructure/repositories/mikro-orders.repository';
import { Order } from '../../../src/modules/orders/domain/order.aggregate';
import { OrderLine } from '../../../src/modules/orders/domain/order-line.entity';
import { createTestOrm, resetDatabase } from '../db';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PRODUCT_ID = '22222222-2222-4222-8222-222222222222';
const CHECKOUT_ID = '33333333-3333-4333-8333-333333333333';

describe('MikroOrdersRepository (integration)', () => {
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
      `insert into users (id, first_name, last_name, email, role_ids, created_at, updated_at)
       values (?, ?, ?, ?, '{}', now(), now())`,
      [USER_ID, 'Test', 'User', 'buyer@example.com'],
    );
    await conn.execute(
      `insert into products (id, name, sku, unit_price, created_at, updated_at, deleted_at)
       values (?, ?, ?, ?, now(), now(), null)`,
      [PRODUCT_ID, 'Paracetamol', 'SKU-001', '25000'],
    );
  });

  it('rejects a second order for the same checkout', async () => {
    const repo = new MikroOrdersRepository(orm.em.fork());

    const makeOrder = () =>
      Order.create({
        checkoutId: CHECKOUT_ID,
        userId: USER_ID,
        lines: [
          OrderLine.create({
            productId: PRODUCT_ID,
            productName: 'Paracetamol',
            productSku: 'SKU-001',
            unitPrice: 25000n,
            quantity: 2,
          }),
        ],
        shippingName: 'Nguyen Van A',
        shippingAddress: '1 Nguyen Hue',
        shippingPhone: '0901234567',
        shippingFee: 0n,
        note: null,
      });

    await repo.create(makeOrder());

    await expect(repo.create(makeOrder())).rejects.toBeInstanceOf(
      ConflictException,
    );

    const rows = await orm.em
      .fork()
      .execute<{ id: string }[]>(
        `select id from orders where checkout_id = ?`,
        [CHECKOUT_ID],
      );

    expect(rows).toHaveLength(1);
  });

  it('finds an order by checkout id', async () => {
    const repo = new MikroOrdersRepository(orm.em.fork());
    const order = Order.create({
      checkoutId: CHECKOUT_ID,
      userId: USER_ID,
      lines: [
        OrderLine.create({
          productId: PRODUCT_ID,
          productName: 'Paracetamol',
          productSku: 'SKU-001',
          unitPrice: 25000n,
          quantity: 1,
        }),
      ],
      shippingName: 'Nguyen Van A',
      shippingAddress: '1 Nguyen Hue',
      shippingPhone: '0901234567',
      shippingFee: 0n,
      note: null,
    });

    await repo.create(order);

    const found = await new MikroOrdersRepository(
      orm.em.fork(),
    ).findByCheckoutId(CHECKOUT_ID);

    expect(found?.getId()).toBe(order.getId());
    expect(found?.getLines()).toHaveLength(1);
    expect(found?.getLines()[0].getProductId()).toBe(PRODUCT_ID);
  });
});
