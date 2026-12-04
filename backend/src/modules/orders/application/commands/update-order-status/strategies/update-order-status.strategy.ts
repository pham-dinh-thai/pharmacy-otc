import { OrderStatus } from '../../../../domain/enums/order-status.enum';
import { Order } from '../../../../domain/order.aggregate';

export interface IUpdateOrderStatusStrategy {
  readonly orderStatus: OrderStatus;

  update(order: Order): Promise<void>;
}

export const UPDATE_ORDER_STATUS_STRATEGIES = 'IUpdateOrderStatusStrategy[]';
