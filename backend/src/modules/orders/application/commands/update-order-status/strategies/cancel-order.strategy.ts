import { Inject, Injectable } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { OrderStatus } from '../../../../domain/enums/order-status.enum';
import { Order } from '../../../../domain/order.aggregate';
import {
  IUpdateOrderStatusStrategy,
  UpdateOrderStatusContext,
} from './update-order-status.strategy';
import {
  type IOrdersRepository,
  ORDERS_REPOSITORY,
} from '../../../../domain/orders.repository';
import { RestockStockCommand } from '../../../../../inventories/application/commands/restock-stock/restock-stock.command';
import { restockItemsFromOrder } from '../../../restock-items-from-order';

@Injectable()
export class CancelOrderStrategy implements IUpdateOrderStatusStrategy {
  public readonly orderStatus: OrderStatus = OrderStatus.CANCELLED;

  public constructor(
    @Inject(ORDERS_REPOSITORY)
    private readonly ordersRepository: IOrdersRepository,

    private readonly commandBus: CommandBus,
  ) {}

  public async update(
    order: Order,
    context: UpdateOrderStatusContext,
  ): Promise<void> {
    const items = restockItemsFromOrder(order);

    order.cancel();

    if (items.length > 0) {
      await this.commandBus.execute(
        new RestockStockCommand(items, context.headers, context.orderId),
      );
    }

    await this.ordersRepository.update(order);
  }
}
