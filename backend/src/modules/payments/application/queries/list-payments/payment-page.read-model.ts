import { PaymentPage } from '../../../domain/payments.repository';
import { PaymentListItemReadModel } from './payment-list-item.read-model';

export class PaymentPageReadModel {
  public constructor(
    public readonly items: PaymentListItemReadModel[],
    public readonly total: number,
    public readonly page: number,
    public readonly limit: number,
  ) {}

  public static fromPaymentPage(
    result: PaymentPage,
    page: number,
    limit: number,
  ): PaymentPageReadModel {
    return new PaymentPageReadModel(
      result.items.map((payment) =>
        PaymentListItemReadModel.fromPayment(payment),
      ),
      result.total,
      page,
      limit,
    );
  }
}
