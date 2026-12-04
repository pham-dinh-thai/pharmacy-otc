import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { AuthGuard } from '../../../../shared/modules/security/auth.guard';
import { PermissionsGuard } from '../../../../shared/modules/security/permissions.guard';
import { RequirePermissions } from '../../../../shared/modules/security/require-permissions.decorator';
import { GetNotificationQuery } from '../../application/queries/get-notification/get-notification.query';
import { NotificationReadModel } from '../../application/queries/get-notification/notification.read-model';
import { ListNotificationsQuery } from '../../application/queries/list-notifications/list-notifications.query';
import { NotificationPageReadModel } from '../../application/queries/list-notifications/notification-page.read-model';
import { ListNotificationsRequest } from './requests/list-notifications.request';

@UseGuards(AuthGuard, PermissionsGuard)
@Controller('notifications')
export class NotificationsController {
  public constructor(private readonly queryBus: QueryBus) {}

  @Get()
  @RequirePermissions(['notifications:read'])
  public findAll(
    @Query() request: ListNotificationsRequest,
  ): Promise<NotificationPageReadModel> {
    return this.queryBus.execute(
      new ListNotificationsQuery({
        search: request.search,
        type: request.type,
        from: request.from ? new Date(request.from) : undefined,
        to: request.to ? new Date(request.to) : undefined,
        page: request.page,
        limit: request.limit,
      }),
    );
  }

  @Get(':id')
  @RequirePermissions(['notifications:read'])
  public findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<NotificationReadModel> {
    return this.queryBus.execute(new GetNotificationQuery(id));
  }
}
