import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  PAYMENTS_REPOSITORY,
  type IPaymentsRepository,
} from '../../../domain/payments.repository';
import { ListPaymentsQuery } from './list-payments.query';
import { PaymentPageReadModel } from './payment-page.read-model';

@QueryHandler(ListPaymentsQuery)
export class ListPaymentsHandler implements IQueryHandler<
  ListPaymentsQuery,
  PaymentPageReadModel
> {
  public constructor(
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: IPaymentsRepository,
  ) {}

  public async execute(
    query: ListPaymentsQuery,
  ): Promise<PaymentPageReadModel> {
    const { filters, page, limit } = query;

    const result = await this.paymentsRepository.findPage({
      search: filters.search,
      status: filters.status,
      provider: filters.provider,
      from: filters.from,
      until: filters.to,
      limit,
      offset: (page - 1) * limit,
    });

    return PaymentPageReadModel.fromPaymentPage(result, page, limit);
  }
}
