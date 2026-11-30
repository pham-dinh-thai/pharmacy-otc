import { PaymentProvider } from '../../../domain/enums/payment-provider.enum';

export type PaymentIpnResult =
  | { kind: 'IGNORED' }
  | {
      kind: 'PAID';
      provider: PaymentProvider;
      transactionRef: string;
      amount: bigint;
      transactionAmount: bigint;
      providerTransactionNo: string | null;
      bankCode: string | null;
      responseCode: string | null;
      raw: Record<string, unknown>;
    };

export interface IPaymentIpnValidator {
  validate(payload: unknown): PaymentIpnResult;
}
