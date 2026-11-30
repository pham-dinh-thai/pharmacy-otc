import { Command } from '@nestjs/cqrs';
import { type PaymentIpnResult } from './payment-ipn-validator.port';

export class HandlePaymentIpnCommand extends Command<void> {
  public constructor(public readonly result: PaymentIpnResult) {
    super();
  }
}
