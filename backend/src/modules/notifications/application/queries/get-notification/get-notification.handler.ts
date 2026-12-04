import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  NOTIFICATIONS_REPOSITORY,
  type INotificationsRepository,
} from '../../../domain/notifications.repository';
import { NotificationNotFoundException } from '../../../domain/exceptions/notification.exception';
import { GetNotificationQuery } from './get-notification.query';
import { NotificationReadModel } from './notification.read-model';

@QueryHandler(GetNotificationQuery)
export class GetNotificationHandler implements IQueryHandler<
  GetNotificationQuery,
  NotificationReadModel
> {
  public constructor(
    @Inject(NOTIFICATIONS_REPOSITORY)
    private readonly notificationsRepository: INotificationsRepository,
  ) {}

  public async execute(
    query: GetNotificationQuery,
  ): Promise<NotificationReadModel> {
    const notification = await this.notificationsRepository.findById(query.id);

    if (!notification) {
      throw new NotificationNotFoundException(query.id);
    }

    return NotificationReadModel.fromNotification(notification);
  }
}
