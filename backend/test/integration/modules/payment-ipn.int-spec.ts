import { jest } from '@jest/globals';
import { MikroORM, RequestContext } from '@mikro-orm/postgresql';
import { CommandBus } from '@nestjs/cqrs';
import { HandlePaymentIpnHandler } from '../../../src/modules/payments/application/commands/handle-payment-ipn/handle-payment-ipn.handler';
import { HandlePaymentIpnCommand } from '../../../src/modules/payments/application/commands/handle-payment-ipn/handle-payment-ipn.command';
import { MikroPaymentsRepository } from '../../../src/modules/payments/infrastructure/repositories/mikro-payments.repository';
import { MikroOrdersRepository } from '../../../src/modules/orders/infrastructure/repositories/mikro-orders.repository';
import { MikroUnitOfWork } from '../../../src/shared/modules/unit-of-work/mikro-unit-of-work';
import { PaymentProvider } from '../../../src/modules/payments/domain/enums/payment-provider.enum';
import { createTestOrm, resetDatabase } from '../db';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PRODUCT_ID = '22222222-2222-4222-8222-222222222222';
const CHECKOUT_ID = '33333333-3333-4333-8333-333333333333';
const ORDER_ID = '44444444-4444-4444-8444-444444444444';
const PAYMENT_ID = '55555555-5555-4555-8555-555555555555';
const TX_REF = 'DH0123456789';

describe('HandlePaymentIpnHandler (integration)', () => {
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
    await conn.execute(
      `insert into orders (id, user_id, checkout_id, shipping_name, shipping_address, shipping_phone, shipping_fee, note, status, payment_status, confirmed_at, delivering_at, completed_at, cancelled_at, failed_at, paid_at, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, null, 'pending', 'unpaid', null, null, null, null, null, null, now(), now())`,
      [
        ORDER_ID,
        USER_ID,
        CHECKOUT_ID,
        'Nguyen Van A',
        '1 Nguyen Hue',
        '0901234567',
        0n,
      ],
    );
    await conn.execute(
      `insert into payments (id, order_id, provider, status, amount, transaction_ref, provider_transaction_no, bank_code, response_code, provider_payload, paid_at, expires_at, created_at, updated_at)
       values (?, ?, ?, 'pending', ?, ?, null, null, null, null, null, null, now(), now())`,
      [PAYMENT_ID, ORDER_ID, PaymentProvider.SEPAY, 25000n, TX_REF],
    );
  });

  it('marks order paid once when the same IPN is delivered twice', async () => {
    const commandBus = {
      execute: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    } as unknown as CommandBus;

    const runHandler = async () => {
      await RequestContext.create(orm.em, async () => {
        const em = orm.em;
        const handler = new HandlePaymentIpnHandler(
          new MikroUnitOfWork(em),
          new MikroPaymentsRepository(em),
          new MikroOrdersRepository(em),
          commandBus,
        );

        await handler.execute(
          new HandlePaymentIpnCommand({
            kind: 'PAID',
            provider: PaymentProvider.SEPAY,
            transactionRef: TX_REF,
            amount: 25000n,
            transactionAmount: 25000n,
            providerTransactionNo: 'SEPAY-1',
            bankCode: 'VCB',
            responseCode: '00',
            raw: { notification_type: 'ORDER_PAID' },
          }),
        );
      });
    };

    await runHandler();
    await runHandler();

    const orders = await orm.em
      .fork()
      .execute<
        Array<{ status: string; payment_status: string; paid_at: Date | null }>
      >(`select status, payment_status, paid_at from orders where id = ?`, [
        ORDER_ID,
      ]);
    const payments = await orm.em
      .fork()
      .execute<
        Array<{ status: string; provider_transaction_no: string | null }>
      >(`select status, provider_transaction_no from payments where id = ?`, [
        PAYMENT_ID,
      ]);

    expect(orders).toHaveLength(1);
    expect(orders[0].status).toBe('confirmed');
    expect(orders[0].payment_status).toBe('paid');
    expect(orders[0].paid_at).not.toBeNull();

    expect(payments).toHaveLength(1);
    expect(payments[0].status).toBe('success');
    expect(payments[0].provider_transaction_no).toBe('SEPAY-1');

    // First call records audit; second call returns early when order already paid.
    expect((commandBus.execute as jest.Mock).mock.calls).toHaveLength(1);
  });
});
