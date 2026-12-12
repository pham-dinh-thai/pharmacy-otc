import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '../../../../domain/enums/order-status.enum';
import {
  IUpdateOrderStatusStrategy,
  UPDATE_ORDER_STATUS_STRATEGIES,
} from './update-order-status.strategy';
import { InvalidOrderStatusException } from '../../../../domain/exceptions/order.exception';

@Injectable()
export class UpdateOrderStatusStrategyResolver {
  public constructor(
    @Inject(UPDATE_ORDER_STATUS_STRATEGIES)
    private readonly strategies: IUpdateOrderStatusStrategy[],
  ) {}

  public resolve(status: OrderStatus) {
    const strategy = this.strategies.find(
      (candidate) => candidate.orderStatus === status,
    );

    if (!strategy) {
      throw new InvalidOrderStatusException(`${status}`, status);
    }

    return strategy;
  }
}
