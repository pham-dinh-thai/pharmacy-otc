import { ConfigService } from '@nestjs/config';
import { SePayPgClient } from 'sepay-pg-node';
import { paymentReferenceForOrder } from '../../../payments/domain/payment-reference';
import { orderPaymentGatewayFields } from '../../../payments/domain/payment-gateway';
import {
  CreateSepayPaymentFormInput,
  CreateSepayPaymentFormResult,
  ICreateSepayPaymentFormPort,
} from '../../application/commands/confirm-checkout/strategies/sepay/create-sepay-payment-form.port';
import { Injectable } from '@nestjs/common';

@Injectable()
export class CreateSepayPaymentFormAdapter implements ICreateSepayPaymentFormPort {
  private readonly client!: SePayPgClient;
  private readonly url!: string;
  private readonly returnUrl!: string;

  public constructor(private readonly configService: ConfigService) {
    this.client = new SePayPgClient({
      env:
        this.configService.get<string>('SEPAY_ENV', 'sandbox') === 'production'
          ? 'production'
          : 'sandbox',
      merchant_id: this.configService.getOrThrow<string>('SEPAY_MERCHANT_ID'),
      secret_key: this.configService.getOrThrow<string>('SEPAY_SECRET_KEY'),
    });

    this.url = this.client.checkout.initCheckoutUrl();

    this.returnUrl =
      this.configService.getOrThrow<string>('PAYMENT_RETURN_URL');
  }

  public getGateway(
    input: CreateSepayPaymentFormInput,
  ): CreateSepayPaymentFormResult {
    const transactionRef = paymentReferenceForOrder(input.orderId);

    const fields = this.client.checkout.initOneTimePaymentFields({
      operation: 'PURCHASE',
      payment_method: 'BANK_TRANSFER',
      order_invoice_number: transactionRef,
      order_amount: input.amount,
      currency: 'VND',
      order_description: `Thanh toan don hang ${transactionRef}`,
      success_url: this.returnUrl,
      error_url: this.returnUrl,
      cancel_url: this.returnUrl,
    });

    return {
      gateway: {
        url: this.url,
        fields: orderPaymentGatewayFields(
          Object.fromEntries(
            Object.entries(fields)
              .filter(([, value]) => value !== undefined)
              .map(([key, value]) => [key, String(value)]),
          ),
        ),
      },
      transactionRef,
    };
  }
}
