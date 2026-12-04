import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '../../../../domain/enums/order-status.enum';
import { Order } from '../../../../domain/order.aggregate';
import { IUpdateOrderStatusStrategy } from './update-order-status.strategy';
import {
  type IOrdersRepository,
  ORDERS_REPOSITORY,
} from '../../../../domain/orders.repository';

@Injectable()
export class DeliveryOrderStrategy implements IUpdateOrderStatusStrategy {
  public readonly orderStatus: OrderStatus = OrderStatus.DELIVERING;

  public constructor(
    @Inject(ORDERS_REPOSITORY)
    private readonly ordersRepository: IOrdersRepository,
  ) {}

  public async update(order: Order): Promise<void> {
    order.startDelivery();

    await this.ordersRepository.update(order);
  }
}
