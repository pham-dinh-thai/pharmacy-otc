import { Injectable } from '@nestjs/common';
import type {
  IPaymentIpnValidator,
  PaymentIpnResult,
} from '../../application/commands/handle-payment-ipn/payment-ipn-validator.port';
import { PaymentProvider } from '../../domain/enums/payment-provider.enum';
import { PaymentInvalidNotificationException } from '../../domain/exceptions/payment.exception';
import { parseSepayIpn } from './sepay-ipn.mapper';

@Injectable()
export class SepayIpnValidator implements IPaymentIpnValidator {
  public validate(payload: unknown): PaymentIpnResult {
    const ipn = parseSepayIpn(payload);

    if (ipn.notificationType !== 'ORDER_PAID') {
      return { kind: 'IGNORED' };
    }

    if (ipn.transaction.status !== 'APPROVED') {
      throw new PaymentInvalidNotificationException();
    }

    return {
      kind: 'PAID',
      provider: PaymentProvider.SEPAY,
      transactionRef: ipn.order.invoiceNumber,
      amount: ipn.order.amount,
      transactionAmount: ipn.transaction.amount,
      providerTransactionNo:
        ipn.transaction.transactionId ?? ipn.transaction.id ?? null,
      bankCode: ipn.transaction.bankCode ?? null,
      responseCode: ipn.transaction.responseCode ?? null,
      raw: ipn.raw,
    };
  }
}
