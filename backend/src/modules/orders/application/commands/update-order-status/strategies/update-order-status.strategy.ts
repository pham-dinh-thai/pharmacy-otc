import { OrderStatus } from '../../../../domain/enums/order-status.enum';
import { Order } from '../../../../domain/order.aggregate';
import type { ActorHeaders } from '../../../../../../shared/types/actor-headers';

export type UpdateOrderStatusContext = {
  headers: ActorHeaders;
  orderId: string;
};

export interface IUpdateOrderStatusStrategy {
  readonly orderStatus: OrderStatus;

  update(order: Order, context: UpdateOrderStatusContext): Promise<void>;
}

export const UPDATE_ORDER_STATUS_STRATEGIES = 'IUpdateOrderStatusStrategy[]';
