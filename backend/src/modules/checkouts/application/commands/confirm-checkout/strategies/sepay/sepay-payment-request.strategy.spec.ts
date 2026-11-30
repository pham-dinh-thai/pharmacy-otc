import { describe, expect, it, jest } from '@jest/globals';
import { CommandBus } from '@nestjs/cqrs';
import { systemActorHeaders } from '../../../../../../../shared/types/actor-headers';
import { CreatePaymentCommand } from '../../../../../../payments/application/commands/create-payment/create-payment.command';
import { PaymentProvider } from '../../../../../../payments/domain/enums/payment-provider.enum';
import { type ICreateSepayPaymentFormPort } from './create-sepay-payment-form.port';
import { SepayPaymentRequestStrategy } from './sepay-payment-request.strategy';

const ORDER_ID = '01931f7a-1c3e-7a61-8f0e-1c2d3e4f5a6c';
const TRANSACTION_REF = 'DH0123456789';
const GATEWAY = {
  url: 'https://pay-sandbox.sepay.vn/thanh-toan',
  fields: [
    { name: 'order_invoice_number', value: TRANSACTION_REF },
    { name: 'order_amount', value: '25000' },
    { name: 'signature', value: 'signed-fields' },
  ],
};

describe('SepayPaymentRequestStrategy', () => {
  it('creates a pending payment from the SePay form port', async () => {
    const execute = jest
      .fn<CommandBus['execute']>()
      .mockResolvedValue({ id: 'payment-id' });
    const getGateway = jest
      .fn<ICreateSepayPaymentFormPort['getGateway']>()
      .mockReturnValue({
        gateway: GATEWAY,
        transactionRef: TRANSACTION_REF,
      });
    const commandBus = { execute } as unknown as CommandBus;
    const strategy = new SepayPaymentRequestStrategy(
      { getGateway },
      commandBus,
    );
    const headers = systemActorHeaders();

    const result = await strategy.buildRequest({
      orderId: ORDER_ID,
      amount: 25000n,
      headers,
    });

    expect(getGateway).toHaveBeenCalledWith({
      orderId: ORDER_ID,
      amount: 25000,
    });
    expect(result).toEqual({
      provider: PaymentProvider.SEPAY,
      transactionRef: TRANSACTION_REF,
      gateway: GATEWAY,
    });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute.mock.calls[0]?.[0]).toBeInstanceOf(CreatePaymentCommand);
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      orderId: ORDER_ID,
      provider: PaymentProvider.SEPAY,
      amount: 25000n,
      transactionRef: TRANSACTION_REF,
      headers,
    });
  });
});
