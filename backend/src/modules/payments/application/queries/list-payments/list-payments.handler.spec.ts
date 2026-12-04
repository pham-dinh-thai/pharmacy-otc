import { describe, expect, it, jest } from '@jest/globals';
import { Payment } from '../../../domain/payment.aggregate';
import { PaymentProvider } from '../../../domain/enums/payment-provider.enum';
import { PaymentStatus } from '../../../domain/enums/payment-status.enum';
import { ListPaymentsHandler } from './list-payments.handler';
import { ListPaymentsQuery } from './list-payments.query';

const ID = '0192f5a0-8f4a-7c3e-9b2d-1a2b3c4d5e6f';
const ORDER_ID = 'd440beec-63a5-47b5-bee0-9def3eb30f7c';
const NOW = new Date('2026-12-04T08:00:00.000Z');

const payment = (): Payment =>
  Payment.fromPersistent({
    id: ID,
    orderId: ORDER_ID,
    provider: PaymentProvider.SEPAY,
    amount: 150000n,
    transactionRef: 'PAY-0001',
    gateway: null,
    status: PaymentStatus.SUCCESS,
    settlement: {
      providerTransactionNo: 'PSP-123',
      bankCode: 'VCB',
      responseCode: '00',
      payload: {},
    },
    expiresAt: null,
    paidAt: NOW,
    createdAt: NOW,
    updatedAt: NOW,
  });

describe('ListPaymentsHandler', () => {
  it('maps filters, page and limit to the repository', async () => {
    const findPage = jest
      .fn<(options: unknown) => Promise<{ items: Payment[]; total: number }>>()
      .mockResolvedValue({ items: [payment()], total: 1 });
    const handler = new ListPaymentsHandler({ findPage } as never);

    const result = await handler.execute(
      new ListPaymentsQuery({
        search: 'PAY',
        status: PaymentStatus.SUCCESS,
        provider: PaymentProvider.SEPAY,
        from: NOW,
        to: NOW,
        page: 2,
        limit: 10,
      }),
    );

    expect(findPage).toHaveBeenCalledWith({
      search: 'PAY',
      status: PaymentStatus.SUCCESS,
      provider: PaymentProvider.SEPAY,
      from: NOW,
      until: NOW,
      limit: 10,
      offset: 10,
    });
    expect(result).toMatchObject({ total: 1, page: 2, limit: 10 });
    expect(result.items[0]).toMatchObject({
      id: ID,
      orderId: ORDER_ID,
      provider: PaymentProvider.SEPAY,
      status: PaymentStatus.SUCCESS,
      amount: 150000,
      transactionRef: 'PAY-0001',
      providerTransactionNo: 'PSP-123',
      bankCode: 'VCB',
      responseCode: '00',
    });
  });

  it('clamps page and limit before querying', async () => {
    const findPage = jest
      .fn<(options: unknown) => Promise<{ items: Payment[]; total: number }>>()
      .mockResolvedValue({ items: [], total: 0 });
    const handler = new ListPaymentsHandler({ findPage } as never);

    await handler.execute(new ListPaymentsQuery({ page: 0, limit: 500 }));

    expect(findPage).toHaveBeenCalledWith({
      search: undefined,
      status: undefined,
      provider: undefined,
      from: undefined,
      until: undefined,
      limit: 100,
      offset: 0,
    });
  });
});
