import { Query } from '@nestjs/cqrs';
import { PaymentProvider } from '../../../domain/enums/payment-provider.enum';
import { PaymentStatus } from '../../../domain/enums/payment-status.enum';
import { PaymentPageReadModel } from './payment-page.read-model';

export type ListPaymentsQueryProps = {
  search?: string;
  status?: PaymentStatus;
  provider?: PaymentProvider;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
};

export class ListPaymentsQuery extends Query<PaymentPageReadModel> {
  public readonly page: number;
  public readonly limit: number;

  public constructor(public readonly filters: ListPaymentsQueryProps = {}) {
    super();

    this.page = Math.max(1, filters.page ?? 1);
    this.limit = Math.min(100, Math.max(1, filters.limit ?? 20));
  }
}
