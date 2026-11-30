import { describe, expect, it } from '@jest/globals';
import { PaymentProvider } from '../../domain/enums/payment-provider.enum';
import { PaymentInvalidNotificationException } from '../../domain/exceptions/payment.exception';
import { SepayIpnValidator } from './sepay-ipn.validator';

const validBody = () => ({
  notification_type: 'ORDER_PAID',
  order: {
    id: 'sepay-order-uuid',
    order_invoice_number: 'DH0123456789',
    order_status: 'CAPTURED',
    order_amount: '25000.00',
  },
  transaction: {
    id: 'sepay-transaction-uuid',
    transaction_id: '68ba94ac80123',
    transaction_status: 'APPROVED',
    transaction_amount: '25000',
    payment_method: 'BANK_TRANSFER',
    bank_code: 'VCB',
    response_code: '00',
  },
});

describe('SepayIpnValidator', () => {
  const validator = new SepayIpnValidator();

  it('normalizes a paid notification', () => {
    const body = validBody();

    expect(validator.validate(body)).toEqual({
      kind: 'PAID',
      provider: PaymentProvider.SEPAY,
      transactionRef: 'DH0123456789',
      amount: 25000n,
      transactionAmount: 25000n,
      providerTransactionNo: '68ba94ac80123',
      bankCode: 'VCB',
      responseCode: '00',
      raw: body,
    });
  });

  it('ignores a non-paid notification', () => {
    const body = validBody();
    body.notification_type = 'TRANSACTION_VOID';

    expect(validator.validate(body)).toEqual({ kind: 'IGNORED' });
  });

  it('rejects a declined transaction', () => {
    const body = validBody();
    body.transaction.transaction_status = 'DECLINED';

    expect(() => validator.validate(body)).toThrow(
      PaymentInvalidNotificationException,
    );
  });
});
