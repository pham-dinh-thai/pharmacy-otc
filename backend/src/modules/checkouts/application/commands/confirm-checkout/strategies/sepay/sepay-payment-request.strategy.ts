import { Inject, Injectable } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { PaymentMethod } from '../../../../../../../shared/domain/enums/payment-method.enum';
import { CreatePaymentCommand } from '../../../../../../payments/application/commands/create-payment/create-payment.command';
import { PaymentProvider } from '../../../../../../payments/domain/enums/payment-provider.enum';
import {
  IOnlinePaymentRequestStrategy,
  PaymentRequestInput,
  PaymentRequestResult,
} from '../online-payment-request.strategy';
import {
  CREATE_SEPAY_PAYMENT_FORM_PORT,
  type ICreateSepayPaymentFormPort,
} from './create-sepay-payment-form.port';

@Injectable()
export class SepayPaymentRequestStrategy implements IOnlinePaymentRequestStrategy {
  public readonly paymentMethod = PaymentMethod.SEPAY;

  public constructor(
    @Inject(CREATE_SEPAY_PAYMENT_FORM_PORT)
    private readonly createSepayPaymentFormPort: ICreateSepayPaymentFormPort,

    private readonly commandBus: CommandBus,
  ) {}

  public async buildRequest(
    input: PaymentRequestInput,
  ): Promise<PaymentRequestResult> {
    const { gateway, transactionRef } =
      this.createSepayPaymentFormPort.getGateway({
        orderId: input.orderId,
        amount: Number(input.amount),
      });

    await this.commandBus.execute(
      new CreatePaymentCommand(
        input.orderId,
        PaymentProvider.SEPAY,
        input.amount,
        transactionRef,
        gateway,
        input.headers,
      ),
    );

    return {
      provider: PaymentProvider.SEPAY,
      transactionRef,
      gateway,
    };
  }
}
