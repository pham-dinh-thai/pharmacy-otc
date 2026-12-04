import { Query } from '@nestjs/cqrs';
import type { OrderDetailReadModel } from './order-detail.read-model';

export class GetOrderByIdQuery extends Query<OrderDetailReadModel> {
  public constructor(
    public readonly orderId: string,
    // Bỏ trống userId khi quản trị xem đơn của bất kỳ khách hàng nào.
    public readonly userId?: string,
  ) {
    super();
  }
}
