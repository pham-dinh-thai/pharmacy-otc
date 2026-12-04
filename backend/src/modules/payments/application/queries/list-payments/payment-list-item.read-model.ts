import type { Payment } from '../../../domain/payment.aggregate';
import type { PaymentProvider } from '../../../domain/enums/payment-provider.enum';
import type { PaymentStatus } from '../../../domain/enums/payment-status.enum';

export class PaymentListItemReadModel {
  public constructor(
    public readonly id: string,
    public readonly orderId: string,
    public readonly provider: PaymentProvider,
    public readonly status: PaymentStatus,
    public readonly amount: number,
    public readonly transactionRef: string,
    public readonly providerTransactionNo: string | null,
    public readonly bankCode: string | null,
    public readonly responseCode: string | null,
    public readonly paidAt: Date | null,
    public readonly expiresAt: Date | null,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  public static fromPayment(payment: Payment): PaymentListItemReadModel {
    const settlement = payment.getSettlement();

    return new PaymentListItemReadModel(
      payment.getId(),
      payment.getOrderId(),
      payment.getProvider(),
      payment.getStatus(),
      Number(payment.getAmount()),
      payment.getTransactionRef(),
      settlement?.providerTransactionNo ?? null,
      settlement?.bankCode ?? null,
      settlement?.responseCode ?? null,
      payment.getPaidAt(),
      payment.getExpiresAt(),
      payment.getCreatedAt(),
      payment.getUpdatedAt(),
    );
  }
}
