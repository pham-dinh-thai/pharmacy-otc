import { describe, expect, it, jest } from '@jest/globals';
import { CommandBus } from '@nestjs/cqrs';
import { HandlePaymentIpnCommand } from '../../application/commands/handle-payment-ipn/handle-payment-ipn.command';
import type {
  IPaymentIpnValidator,
  PaymentIpnResult,
} from '../../application/commands/handle-payment-ipn/payment-ipn-validator.port';
import { PaymentProvider } from '../../domain/enums/payment-provider.enum';
import { SepayIpnController } from './sepay-ipn.controller';

const body = {
  notification_type: 'ORDER_PAID',
  order: {
    id: 'sepay-order-uuid',
    order_invoice_number: 'DH0123456789',
    order_status: 'CAPTURED',
    order_amount: '25000',
  },
  transaction: {
    id: 'sepay-transaction-uuid',
    transaction_id: '68ba94ac80123',
    transaction_status: 'APPROVED',
    transaction_amount: '25000',
    payment_method: 'BANK_TRANSFER',
  },
};

const paidResult: PaymentIpnResult = {
  kind: 'PAID',
  provider: PaymentProvider.SEPAY,
  transactionRef: 'DH0123456789',
  amount: 25000n,
  transactionAmount: 25000n,
  providerTransactionNo: '68ba94ac80123',
  bankCode: null,
  responseCode: null,
  raw: body,
};

describe('SepayIpnController', () => {
  it('validates the body and dispatches the IPN command', async () => {
    const execute = jest.fn<CommandBus['execute']>(() => Promise.resolve());
    const validate = jest
      .fn<IPaymentIpnValidator['validate']>()
      .mockReturnValue(paidResult);
    const controller = new SepayIpnController(
      { execute } as unknown as CommandBus,
      { validate },
    );

    await expect(controller.handle(body)).resolves.toEqual({ success: true });
    expect(validate).toHaveBeenCalledWith(body);
    expect(execute).toHaveBeenCalledWith(
      new HandlePaymentIpnCommand(paidResult),
    );
  });

  it('rejects an invalid body before dispatching', async () => {
    const execute = jest.fn<CommandBus['execute']>(() => Promise.resolve());
    const validate = jest
      .fn<IPaymentIpnValidator['validate']>()
      .mockImplementation(() => {
        throw new Error('invalid IPN');
      });
    const controller = new SepayIpnController(
      { execute } as unknown as CommandBus,
      { validate },
    );

    await expect(controller.handle({})).rejects.toThrow('invalid IPN');
    expect(execute).not.toHaveBeenCalled();
  });
});
