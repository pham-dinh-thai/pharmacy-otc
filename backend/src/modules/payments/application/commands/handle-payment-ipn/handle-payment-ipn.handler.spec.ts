import { describe, expect, it, jest } from '@jest/globals';
import { CommandBus } from '@nestjs/cqrs';
import { type IUnitOfWork } from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { RecordAuditLogCommand } from '../../../../audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { Order } from '../../../../orders/domain/order.aggregate';
import { OrderLine } from '../../../../orders/domain/order-line.entity';
import { OrderPaymentStatus } from '../../../../orders/domain/enums/order-payment-status.enum';
import { OrderStatus } from '../../../../orders/domain/enums/order-status.enum';
import { OrderNotFoundException } from '../../../../orders/domain/exceptions/order.exception';
import type { IOrdersRepository } from '../../../../orders/domain/orders.repository';
import { PaymentProvider } from '../../../domain/enums/payment-provider.enum';
import { PaymentStatus } from '../../../domain/enums/payment-status.enum';
import {
  PaymentAmountMismatchException,
  PaymentInvalidNotificationException,
  PaymentNotFoundException,
} from '../../../domain/exceptions/payment.exception';
import { Payment } from '../../../domain/payment.aggregate';
import type { IPaymentsRepository } from '../../../domain/payments.repository';
import { HandlePaymentIpnCommand } from './handle-payment-ipn.command';
import { type PaymentIpnResult } from './payment-ipn-validator.port';
import { HandlePaymentIpnHandler } from './handle-payment-ipn.handler';

const USER_ID = '9f7a1c3e-2b4d-4a61-8f0e-1c2d3e4f5a6b';
const CHECKOUT_ID = '01931f7a-1c3e-7a61-8f0e-1c2d3e4f5a6b';
const PRODUCT_ID = '642b3190-9e97-4ce3-8533-894bc879b4fc';
const TRANSACTION_REF = 'DH0123456789';

type PaidResult = Extract<PaymentIpnResult, { kind: 'PAID' }>;

const createResult = (overrides: Partial<PaidResult> = {}): PaidResult => ({
  kind: 'PAID',
  provider: PaymentProvider.SEPAY,
  transactionRef: TRANSACTION_REF,
  amount: 25000n,
  transactionAmount: 25000n,
  providerTransactionNo: '68ba94ac80123',
  bankCode: null,
  responseCode: null,
  raw: { notification_type: 'ORDER_PAID' },
  ...overrides,
});

type SetupOptions = {
  result?: PaymentIpnResult;
  paymentFound?: boolean;
  orderFound?: boolean;
  orderAlreadyPaid?: boolean;
};

const setup = ({
  result = createResult(),
  paymentFound = true,
  orderFound = true,
  orderAlreadyPaid = false,
}: SetupOptions = {}) => {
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

  if (orderAlreadyPaid) order.markPaid();

  const payment = Payment.create({
    orderId: order.getId(),
    provider: PaymentProvider.SEPAY,
    amount: 25000n,
    transactionRef: TRANSACTION_REF,
    gateway: {
      url: 'https://pay.example',
      fields: [{ name: 'merchant', value: 'SP-TEST' }],
    },
  });

  const findPayment = jest
    .fn<IPaymentsRepository['findByTransactionRef']>()
    .mockResolvedValue(paymentFound ? payment : null);
  const updatePayment = jest
    .fn<IPaymentsRepository['update']>()
    .mockImplementation((value) => Promise.resolve(value));
  const findOrder = jest
    .fn<IOrdersRepository['findById']>()
    .mockResolvedValue(orderFound ? order : null);
  const updateOrder = jest
    .fn<IOrdersRepository['update']>()
    .mockImplementation((value) => Promise.resolve(value));
  const execute = jest.fn<CommandBus['execute']>(() =>
    Promise.resolve({ id: 'audit-id' }),
  );
  const run = jest.fn<IUnitOfWork['run']>((work) => work());

  const handler = new HandlePaymentIpnHandler(
    { run } as unknown as IUnitOfWork,
    {
      findByTransactionRef: findPayment,
      update: updatePayment,
    } as unknown as IPaymentsRepository,
    {
      findById: findOrder,
      update: updateOrder,
    } as unknown as IOrdersRepository,
    { execute } as unknown as CommandBus,
  );

  return {
    handler,
    result,
    order,
    payment,
    findPayment,
    findOrder,
    updatePayment,
    updateOrder,
    execute,
  };
};

describe('HandlePaymentIpnHandler', () => {
  it('settles the payment, marks the order paid and records an audit entry', async () => {
    const {
      handler,
      result,
      payment,
      order,
      findPayment,
      findOrder,
      updatePayment,
      updateOrder,
      execute,
    } = setup();

    await expect(
      handler.execute(new HandlePaymentIpnCommand(result)),
    ).resolves.toBeUndefined();

    expect(findPayment).toHaveBeenCalledWith(TRANSACTION_REF, {
      forUpdate: true,
    });
    expect(findOrder).toHaveBeenCalledWith(payment.getOrderId(), {
      forUpdate: true,
    });
    expect(payment.getStatus()).toBe(PaymentStatus.SUCCESS);
    expect(payment.getSettlement()).toMatchObject({
      providerTransactionNo: '68ba94ac80123',
      payload: result.kind === 'PAID' ? result.raw : undefined,
    });
    expect(order.getPaymentStatus()).toBe(OrderPaymentStatus.PAID);
    expect(updatePayment).toHaveBeenCalledWith(payment);
    expect(updateOrder).toHaveBeenCalledWith(order);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute.mock.calls[0]?.[0]).toBeInstanceOf(RecordAuditLogCommand);
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      props: {
        before: {
          orderStatus: OrderStatus.PENDING,
          paymentStatus: OrderPaymentStatus.UNPAID,
          providerPaymentStatus: PaymentStatus.PENDING,
          providerTransactionNo: null,
        },
        after: {
          orderStatus: OrderStatus.CONFIRMED,
          paymentStatus: OrderPaymentStatus.PAID,
          providerPaymentStatus: PaymentStatus.SUCCESS,
          providerTransactionNo: '68ba94ac80123',
        },
      },
    });
  });

  it('acknowledges an ignored notification without touching payment or order', async () => {
    const { handler, findPayment, updatePayment, updateOrder, execute } = setup(
      {
        result: { kind: 'IGNORED' },
      },
    );

    await handler.execute(new HandlePaymentIpnCommand({ kind: 'IGNORED' }));

    expect(findPayment).not.toHaveBeenCalled();
    expect(updatePayment).not.toHaveBeenCalled();
    expect(updateOrder).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects a mismatched provider', async () => {
    const { handler, updatePayment } = setup({
      result: createResult({ provider: PaymentProvider.ZALOPAY }),
    });

    await expect(
      handler.execute(
        new HandlePaymentIpnCommand(
          createResult({ provider: PaymentProvider.ZALOPAY }),
        ),
      ),
    ).rejects.toBeInstanceOf(PaymentInvalidNotificationException);
    expect(updatePayment).not.toHaveBeenCalled();
  });

  it('rejects an order amount mismatch', async () => {
    const { handler } = setup({
      result: createResult({ amount: 99999n }),
    });

    await expect(
      handler.execute(
        new HandlePaymentIpnCommand(createResult({ amount: 99999n })),
      ),
    ).rejects.toBeInstanceOf(PaymentAmountMismatchException);
  });

  it('rejects a transaction amount mismatch', async () => {
    const { handler } = setup({
      result: createResult({ transactionAmount: 99999n }),
    });

    await expect(
      handler.execute(
        new HandlePaymentIpnCommand(
          createResult({ transactionAmount: 99999n }),
        ),
      ),
    ).rejects.toBeInstanceOf(PaymentAmountMismatchException);
  });

  it('rejects an unknown invoice number', async () => {
    const { handler } = setup({ paymentFound: false });

    await expect(
      handler.execute(new HandlePaymentIpnCommand(createResult())),
    ).rejects.toBeInstanceOf(PaymentNotFoundException);
  });

  it('rejects a missing order', async () => {
    const { handler } = setup({ orderFound: false });

    await expect(
      handler.execute(new HandlePaymentIpnCommand(createResult())),
    ).rejects.toBeInstanceOf(OrderNotFoundException);
  });

  it('does not re-mark an already paid order on a retried IPN', async () => {
    const { handler, result, payment, updateOrder, execute } = setup({
      orderAlreadyPaid: true,
    });
    payment.markSucceeded({
      providerTransactionNo:
        result.kind === 'PAID' ? result.providerTransactionNo : null,
      bankCode: null,
      responseCode: null,
      payload: result.kind === 'PAID' ? result.raw : {},
    });

    await handler.execute(new HandlePaymentIpnCommand(result));

    expect(updateOrder).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });
});
