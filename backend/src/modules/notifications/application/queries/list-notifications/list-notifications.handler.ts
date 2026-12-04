import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  NOTIFICATIONS_REPOSITORY,
  type INotificationsRepository,
} from '../../../domain/notifications.repository';
import { ListNotificationsQuery } from './list-notifications.query';
import { NotificationPageReadModel } from './notification-page.read-model';

@QueryHandler(ListNotificationsQuery)
export class ListNotificationsHandler implements IQueryHandler<
  ListNotificationsQuery,
  NotificationPageReadModel
> {
  public constructor(
    @Inject(NOTIFICATIONS_REPOSITORY)
    private readonly notificationsRepository: INotificationsRepository,
  ) {}

  public async execute(
    query: ListNotificationsQuery,
  ): Promise<NotificationPageReadModel> {
    const { filters, page, limit } = query;

    const result = await this.notificationsRepository.findPage({
      search: filters.search,
      type: filters.type,
      from: filters.from,
      until: filters.to,
      limit,
      offset: (page - 1) * limit,
    });

    return NotificationPageReadModel.fromNotificationPage(result, page, limit);
  }
}
