import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ActorContext } from '../../../../shared/modules/security/actor-context.decorator';
import { AuthGuard } from '../../../../shared/modules/security/auth.guard';
import { PermissionsGuard } from '../../../../shared/modules/security/permissions.guard';
import { RequirePermissions } from '../../../../shared/modules/security/require-permissions.decorator';
import type { ActorHeaders } from '../../../../shared/types/actor-headers';
import { GetPaymentGatewayQuery } from '../../application/queries/get-payment-gateway/get-payment-gateway.query';
import type { PaymentGatewayReadModel } from '../../application/queries/get-payment-gateway/payment-gateway.read-model';
import { ListPaymentsQuery } from '../../application/queries/list-payments/list-payments.query';
import type { PaymentPageReadModel } from '../../application/queries/list-payments/payment-page.read-model';
import { ListPaymentsRequest } from './requests/list-payments.request';

@Controller('payments')
@UseGuards(AuthGuard, PermissionsGuard)
export class PaymentsController {
  public constructor(private readonly queryBus: QueryBus) {}

  @Get()
  @RequirePermissions(['payments:read'])
  public findAll(
    @Query() request: ListPaymentsRequest,
  ): Promise<PaymentPageReadModel> {
    return this.queryBus.execute(
      new ListPaymentsQuery({
        search: request.search,
        status: request.status,
        provider: request.provider,
        from: request.from ? new Date(request.from) : undefined,
        to: request.to ? new Date(request.to) : undefined,
        page: request.page,
        limit: request.limit,
      }),
    );
  }

  @Get('orders/:orderId')
  public getGateway(
    @Param('orderId') orderId: string,
    @ActorContext() headers: ActorHeaders,
  ): Promise<PaymentGatewayReadModel> {
    return this.queryBus.execute(
      new GetPaymentGatewayQuery(orderId, headers.actorId),
    );
  }
}
