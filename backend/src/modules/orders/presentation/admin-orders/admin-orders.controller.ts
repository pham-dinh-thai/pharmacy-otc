import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ActorContext } from '../../../../shared/modules/security/actor-context.decorator';
import { AuthGuard } from '../../../../shared/modules/security/auth.guard';
import { PermissionsGuard } from '../../../../shared/modules/security/permissions.guard';
import { RequirePermissions } from '../../../../shared/modules/security/require-permissions.decorator';
import type { ActorHeaders } from '../../../../shared/types/actor-headers';
import { UpdateOrderStatusCommand } from '../../application/commands/update-order-status/update-order-status.command';
import { GetOrderByIdQuery } from '../../application/queries/get-order-by-id/get-order-by-id.query';
import type { OrderDetailReadModel } from '../../application/queries/get-order-by-id/order-detail.read-model';
import { GetOrdersQuery } from '../../application/queries/get-orders/get-orders.query';
import type { OrderListPageReadModel } from '../../application/queries/get-orders/order-list-page.read-model';
import { ListOrdersRequest } from '../orders/requests/list-orders.request';
import { UpdateOrderStatusRequest } from '../orders/requests/update-order-status.request';

/**
 * Tra cứu và xử lý đơn của mọi khách hàng cho nhân viên bán hàng/dược sĩ.
 * Tách khỏi `OrdersController` để khách không bao giờ chạm tới danh sách
 * toàn hệ thống; quyền được chặn ngay ở từng route.
 */
@Controller('admin/orders')
@UseGuards(AuthGuard, PermissionsGuard)
export class AdminOrdersController {
  public constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @RequirePermissions(['orders:read'])
  public findAll(
    @Query() request: ListOrdersRequest,
  ): Promise<OrderListPageReadModel> {
    return this.queryBus.execute(
      new GetOrdersQuery(
        undefined,
        request.status,
        request.cursor,
        request.limit,
      ),
    );
  }

  @Get(':id')
  @RequirePermissions(['orders:read'])
  public findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<OrderDetailReadModel> {
    return this.queryBus.execute(new GetOrderByIdQuery(id));
  }

  @Patch(':id/status')
  @RequirePermissions(['orders:process'])
  public updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() request: UpdateOrderStatusRequest,
    @ActorContext() headers: ActorHeaders,
  ): Promise<void> {
    return this.commandBus.execute(
      new UpdateOrderStatusCommand(id, request.status, headers),
    );
  }
}
