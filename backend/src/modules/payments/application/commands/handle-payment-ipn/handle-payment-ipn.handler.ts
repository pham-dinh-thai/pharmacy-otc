import { Inject } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { systemActorHeaders } from '../../../../../shared/types/actor-headers';
import { RecordAuditLogCommand } from '../../../../audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { recordAuditProps } from '../../../../audit-logs/application/record-audit-log-props';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { OrderPaymentStatus } from '../../../../orders/domain/enums/order-payment-status.enum';
import { OrderNotFoundException } from '../../../../orders/domain/exceptions/order.exception';
import {
  ORDERS_REPOSITORY,
  type IOrdersRepository,
} from '../../../../orders/domain/orders.repository';
import {
  PaymentAmountMismatchException,
  PaymentInvalidNotificationException,
  PaymentNotFoundException,
} from '../../../domain/exceptions/payment.exception';
import {
  PAYMENTS_REPOSITORY,
  type IPaymentsRepository,
} from '../../../domain/payments.repository';
import { HandlePaymentIpnCommand } from './handle-payment-ipn.command';

@CommandHandler(HandlePaymentIpnCommand)
export class HandlePaymentIpnHandler implements ICommandHandler<HandlePaymentIpnCommand> {
  public constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,

    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: IPaymentsRepository,

    @Inject(ORDERS_REPOSITORY)
    private readonly ordersRepository: IOrdersRepository,

    private readonly commandBus: CommandBus,
  ) {}

  public async execute(command: HandlePaymentIpnCommand): Promise<void> {
    return this.unitOfWork.run(async () => {
      const { result } = command;

      if (result.kind === 'IGNORED') {
        return;
      }

      const payment = await this.paymentsRepository.findByTransactionRef(
        result.transactionRef,
        { forUpdate: true },
      );

      if (!payment) {
        throw new PaymentNotFoundException(result.transactionRef);
      }

      if (payment.getProvider() !== result.provider) {
        throw new PaymentInvalidNotificationException();
      }

      if (
        payment.getAmount() !== result.amount ||
        payment.getAmount() !== result.transactionAmount
      ) {
        throw new PaymentAmountMismatchException();
      }

      const paymentBefore = payment.getBefore();

      payment.markSucceeded({
        providerTransactionNo: result.providerTransactionNo,
        bankCode: result.bankCode,
        responseCode: result.responseCode,
        payload: result.raw,
      });

      const paymentAfter = payment.toSnapshot();

      await this.paymentsRepository.update(payment);

      const order = await this.ordersRepository.findById(payment.getOrderId(), {
        forUpdate: true,
      });

      if (!order) {
        throw new OrderNotFoundException(payment.getOrderId());
      }

      if (order.getPaymentStatus() === OrderPaymentStatus.PAID) {
        return;
      }

      const orderBefore = order.getBefore();

      order.markPaid();

      const orderAfter = order.toSnapshot();

      await this.ordersRepository.update(order);

      await this.commandBus.execute(
        new RecordAuditLogCommand(
          recordAuditProps(systemActorHeaders(), {
            action: 'payment_ipn',
            entityType: EntityType.ORDERS,
            entityId: order.getId(),
            before: {
              orderStatus: orderBefore.status,
              paymentStatus: orderBefore.paymentStatus,
              providerPaymentStatus: paymentBefore.status,
              providerTransactionNo: paymentBefore.providerTransactionNo,
            },
            after: {
              orderStatus: orderAfter.status,
              paymentStatus: orderAfter.paymentStatus,
              paidAt: orderAfter.paidAt,
              providerPaymentStatus: paymentAfter.status,
              providerTransactionNo: paymentAfter.providerTransactionNo,
            },
          }),
        ),
      );
    });
  }
}
