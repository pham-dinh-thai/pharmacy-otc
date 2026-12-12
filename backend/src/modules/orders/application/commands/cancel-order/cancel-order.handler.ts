import { Inject } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { RecordAuditLogCommand } from '../../../../audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { recordAuditProps } from '../../../../audit-logs/application/record-audit-log-props';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { RestockStockCommand } from '../../../../inventories/application/commands/restock-stock/restock-stock.command';
import { OrderNotFoundException } from '../../../domain/exceptions/order.exception';
import type { OrderStatus } from '../../../domain/enums/order-status.enum';
import {
  ORDERS_REPOSITORY,
  type IOrdersRepository,
} from '../../../domain/orders.repository';
import { restockItemsFromOrder } from '../../restock-items-from-order';
import { CancelOrderCommand } from './cancel-order.command';

@CommandHandler(CancelOrderCommand)
export class CancelOrderHandler implements ICommandHandler<
  CancelOrderCommand,
  { id: string; status: OrderStatus }
> {
  public constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,

    @Inject(ORDERS_REPOSITORY)
    private readonly ordersRepository: IOrdersRepository,

    private readonly commandBus: CommandBus,
  ) {}

  public async execute(
    command: CancelOrderCommand,
  ): Promise<{ id: string; status: OrderStatus }> {
    return this.unitOfWork.run(async () => {
      const order = await this.ordersRepository.findById(command.orderId, {
        forUpdate: true,
      });

      if (!order || order.getUserId() !== command.userId) {
        throw new OrderNotFoundException(command.orderId);
      }

      const beforeStatus = order.getStatus();
      order.cancel();

      await this.commandBus.execute(
        new RestockStockCommand(
          restockItemsFromOrder(order),
          command.headers,
          command.orderId,
        ),
      );

      await this.ordersRepository.update(order);

      await this.commandBus.execute(
        new RecordAuditLogCommand(
          recordAuditProps(command.headers, {
            action: 'cancel',
            entityType: EntityType.ORDERS,
            entityId: command.orderId,
            before: { status: beforeStatus },
            after: {
              status: order.getStatus(),
              cancelledAt: order.getCancelledAt()?.toISOString() ?? null,
            },
          }),
        ),
      );

      return { id: command.orderId, status: order.getStatus() };
    });
  }
}
