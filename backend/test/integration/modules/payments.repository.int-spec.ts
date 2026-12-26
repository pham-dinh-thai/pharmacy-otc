import { MikroORM } from '@mikro-orm/postgresql';
import { MikroPaymentsRepository } from '../../../src/modules/payments/infrastructure/repositories/mikro-payments.repository';
import { Payment } from '../../../src/modules/payments/domain/payment.aggregate';
import { PaymentProvider } from '../../../src/modules/payments/domain/enums/payment-provider.enum';
import { PaymentStatus } from '../../../src/modules/payments/domain/enums/payment-status.enum';
import { createTestOrm, resetDatabase } from '../db';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PRODUCT_ID = '22222222-2222-4222-8222-222222222222';
const CHECKOUT_ID = '33333333-3333-4333-8333-333333333333';
const ORDER_ID = '44444444-4444-4444-8444-444444444444';
const PAYMENT_ID = '55555555-5555-4555-8555-555555555555';
const TX_REF = 'DH0123456789';

describe('MikroPaymentsRepository (integration)', () => {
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
       values (?, ?, ?, ?, ?, ?, ?, null, ?, ?, null, null, null, null, null, null, now(), now())`,
      [
        ORDER_ID,
        USER_ID,
        CHECKOUT_ID,
        'Nguyen Van A',
        '1 Nguyen Hue',
        '0901234567',
        0n,
        'pending',
        'unpaid',
      ],
    );
  });

  it('stores and loads a payment by transaction ref', async () => {
    const repo = new MikroPaymentsRepository(orm.em.fork());
    const payment = Payment.create({
      orderId: ORDER_ID,
      provider: PaymentProvider.SEPAY,
      amount: 25000n,
      transactionRef: TX_REF,
      gateway: {
        url: 'https://pay.example',
        fields: [{ name: 'merchant', value: 'SP-TEST' }],
      },
    });

    // Keep deterministic id for assertion/debugging.
    Object.defineProperty(payment, 'id', {
      value: { toString: () => PAYMENT_ID },
      configurable: true,
    });

    await repo.create(payment);

    const found = await new MikroPaymentsRepository(
      orm.em.fork(),
    ).findByTransactionRef(TX_REF);

    expect(found?.getOrderId()).toBe(ORDER_ID);
    expect(found?.getAmount()).toBe(25000n);
    expect(found?.getStatus()).toBe(PaymentStatus.PENDING);
  });

  it('keeps a settled payment SUCCESS when the same IPN is processed again', async () => {
    const repo = new MikroPaymentsRepository(orm.em.fork());
    const payment = Payment.fromPersistent({
      id: PAYMENT_ID,
      orderId: ORDER_ID,
      provider: PaymentProvider.SEPAY,
      amount: 25000n,
      transactionRef: TX_REF,
      gateway: {
        url: 'https://pay.example',
        fields: [{ name: 'merchant', value: 'SP-TEST' }],
      },
      status: PaymentStatus.PENDING,
      settlement: null,
      expiresAt: null,
      paidAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    await repo.create(payment);

    const first = await new MikroPaymentsRepository(
      orm.em.fork(),
    ).findByTransactionRef(TX_REF, { forUpdate: false });
    expect(first).not.toBeNull();
    first!.markSucceeded({
      providerTransactionNo: 'SEPAY-1',
      bankCode: 'VCB',
      responseCode: '00',
      payload: { notification_type: 'ORDER_PAID' },
    });
    await new MikroPaymentsRepository(orm.em.fork()).update(first!);

    const second = await new MikroPaymentsRepository(
      orm.em.fork(),
    ).findByTransactionRef(TX_REF);
    expect(second).not.toBeNull();
    second!.markSucceeded({
      providerTransactionNo: 'SEPAY-1',
      bankCode: 'VCB',
      responseCode: '00',
      payload: { notification_type: 'ORDER_PAID' },
    });
    await new MikroPaymentsRepository(orm.em.fork()).update(second!);

    const rows = await orm.em
      .fork()
      .execute<
        Array<{ status: string; provider_transaction_no: string | null }>
      >(
        `select status, provider_transaction_no from payments where transaction_ref = ?`,
        [TX_REF],
      );

    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('success');
    expect(rows[0].provider_transaction_no).toBe('SEPAY-1');
  });
});
