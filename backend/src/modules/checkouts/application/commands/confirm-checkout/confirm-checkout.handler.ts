import { Inject } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { RecordAuditLogCommand } from '../../../../audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { recordAuditProps } from '../../../../audit-logs/application/record-audit-log-props';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { DeductCartItemsCommand } from '../../../../carts/application/commands/deduct-cart-items/deduct-cart-items.command';
import { CreateOrderCommand } from '../../../../orders/application/commands/create-order/create-order.command';
import {
  CHECKOUTS_REPOSITORY,
  type ICheckoutRepository,
} from '../../../domain/checkouts.repository';
import { CheckoutNotFoundException } from '../../../domain/exceptions/checkout.exception';
import { isOnlinePaymentMethod } from '../../../../../shared/domain/enums/payment-method.enum';
import { ConfirmCheckoutCommand } from './confirm-checkout.command';
import type { ConfirmCheckoutResult } from './confirm-checkout.command';
import { OnlinePaymentRequestStrategyResolver } from './strategies/online-payment-request.strategy-resolver';
import { Checkout } from '../../../domain/checkout.aggregate';
import { ActorHeaders } from '../../../../../shared/types/actor-headers';
import type { PaymentRequestResult } from './strategies/online-payment-request.strategy';

@CommandHandler(ConfirmCheckoutCommand)
export class ConfirmCheckoutHandler implements ICommandHandler<ConfirmCheckoutCommand> {
  public constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,

    @Inject(CHECKOUTS_REPOSITORY)
    private readonly checkoutsRepository: ICheckoutRepository,

    private readonly commandBus: CommandBus,

    private readonly paymentStrategyResolver: OnlinePaymentRequestStrategyResolver,
  ) {}

  public async execute(
    command: ConfirmCheckoutCommand,
  ): Promise<ConfirmCheckoutResult> {
    return this.unitOfWork.run(async () => {
      const checkout = await this.getCheckout(
        command.id,
        command.headers.actorId,
      );

      await this.confirmCheckout(checkout);

      const { orderId } = await this.createOrder(checkout, command.headers);

      await this.deductCartItems(checkout);

      const payment = await this.resolveIfOnlinePayment(
        checkout,
        orderId,
        command.headers,
      );

      await this.recordAudit(checkout, orderId, payment, command.headers);

      return {
        id: checkout.getId(),
        status: checkout.getStatus(),
        orderId,
        paymentMode: payment ? 'online' : 'offline',
        provider: payment?.provider ?? null,
      };
    });
  }

  private async getCheckout(id: string, actorId: string): Promise<Checkout> {
    const checkout = await this.checkoutsRepository.findById(id, {
      forUpdate: true,
    });

    if (!checkout || checkout.getUserId() !== actorId) {
      throw new CheckoutNotFoundException(id);
    }

    return checkout;
  }

  private async confirmCheckout(checkout: Checkout): Promise<void> {
    checkout.confirm();

    await this.checkoutsRepository.update(checkout);
  }

  private async createOrder(
    checkout: Checkout,
    headers: ActorHeaders,
  ): Promise<{ orderId: string }> {
    const lines = checkout.getLines().map((line) => ({
      productId: line.getProductId(),
      quantity: line.getQuantity(),
      productName: line.getProductName(),
      productSku: line.getProductSku(),
      unitPrice: line.getUnitPrice(),
    }));

    const { id } = await this.commandBus.execute(
      new CreateOrderCommand(
        checkout.getId(),
        checkout.getUserId(),
        lines,
        checkout.getShippingName(),
        checkout.getShippingAddress(),
        checkout.getShippingPhone(),
        0n,
        null,
        headers,
      ),
    );

    return { orderId: id };
  }

  private async deductCartItems(checkout: Checkout): Promise<void> {
    await this.commandBus.execute(
      new DeductCartItemsCommand(
        { userId: checkout.getUserId() },
        checkout.getLines().map((line) => ({
          productId: line.getProductId(),
          quantity: line.getQuantity(),
        })),
      ),
    );
  }

  private async resolveIfOnlinePayment(
    checkout: Checkout,
    orderId: string,
    headers: ActorHeaders,
  ): Promise<PaymentRequestResult | null> {
    const paymentMethod = checkout.getPaymentMethod();

    return isOnlinePaymentMethod(paymentMethod)
      ? await this.paymentStrategyResolver.resolve(paymentMethod).buildRequest({
          orderId,
          amount: checkout.getAmount(),
          headers,
        })
      : null;
  }

  private async recordAudit(
    checkout: Checkout,
    orderId: string,
    payment: PaymentRequestResult | null,
    headers: ActorHeaders,
  ): Promise<void> {
    await this.commandBus.execute(
      new RecordAuditLogCommand(
        recordAuditProps(headers, {
          action: 'confirm',
          entityType: EntityType.CHECKOUTS,
          entityId: checkout.getId(),
          before: checkout.getBefore(),
          after: {
            ...checkout.toSnapshot(),
            orderId,
            paymentMode: payment ? 'online' : 'offline',
            provider: payment?.provider ?? null,
          },
        }),
      ),
    );
  }
}
