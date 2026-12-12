import { Command } from '@nestjs/cqrs';
import { OrderStatus } from '../../../domain/enums/order-status.enum';
import { ActorHeaders } from '../../../../../shared/types/actor-headers';

export class UpdateOrderStatusCommand extends Command<void> {
  public constructor(
    public readonly id: string,
    public readonly status: OrderStatus,
    public readonly headers: ActorHeaders,
  ) {
    super();
  }
}
