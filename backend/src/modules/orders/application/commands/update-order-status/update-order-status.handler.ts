import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UpdateOrderStatusCommand } from './update-order-status.command';
import { Inject } from '@nestjs/common';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import {
  type IOrdersRepository,
  ORDERS_REPOSITORY,
} from '../../../domain/orders.repository';
import { OrderNotFoundException } from '../../../domain/exceptions/order.exception';
import { Order } from '../../../domain/order.aggregate';
import { OrderStatus } from '../../../domain/enums/order-status.enum';
import { RecordAuditLogCommand } from '../../../../audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { recordAuditProps } from '../../../../audit-logs/application/record-audit-log-props';
import { ActorHeaders } from '../../../../../shared/types/actor-headers';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { UpdateOrderStatusStrategyResolver } from './strategies/update-order-status.strategy-resolver';

@CommandHandler(UpdateOrderStatusCommand)
export class UpdateOrderStatusHandler implements ICommandHandler<UpdateOrderStatusCommand> {
  public constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,

    @Inject(ORDERS_REPOSITORY)
    private readonly ordersRepository: IOrdersRepository,

    private readonly updateOrderStatusStrategyResolver: UpdateOrderStatusStrategyResolver,

    private readonly commandBus: CommandBus,
  ) {}

  public async execute(command: UpdateOrderStatusCommand): Promise<void> {
    return this.unitOfWork.run(async () => {
      const order = await this.getOrder(command.id);

      await this.updateOrderStatus(order, command.status, command.headers);

      await this.recordAudit(order, command.headers);
    });
  }

  private async getOrder(id: string): Promise<Order> {
    const order = await this.ordersRepository.findById(id, {
      forUpdate: true,
    });

    if (!order) {
      throw new OrderNotFoundException(id);
    }

    return order;
  }

  private async updateOrderStatus(
    order: Order,
    status: OrderStatus,
    headers: ActorHeaders,
  ): Promise<void> {
    await this.updateOrderStatusStrategyResolver
      .resolve(status)
      .update(order, { headers, orderId: order.getId() });
  }

  private async recordAudit(order: Order, headers: ActorHeaders) {
    await this.commandBus.execute(
      new RecordAuditLogCommand(
        recordAuditProps(headers, {
          action: 'update_status',
          entityType: EntityType.ORDERS,
          entityId: order.getId(),
          before: { status: order.getBefore().status },
          after: { status: order.getStatus() },
          metadata: { from: order.getBefore().status, to: order.getStatus() },
        }),
      ),
    );
  }
}
