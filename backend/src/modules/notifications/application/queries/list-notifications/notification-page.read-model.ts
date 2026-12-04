import { NotificationPage } from '../../../domain/notifications.repository';
import { NotificationListItemReadModel } from './notification-list-item.read-model';

export class NotificationPageReadModel {
  public constructor(
    public readonly items: NotificationListItemReadModel[],
    public readonly total: number,
    public readonly page: number,
    public readonly limit: number,
  ) {}

  public static fromNotificationPage(
    result: NotificationPage,
    page: number,
    limit: number,
  ): NotificationPageReadModel {
    return new NotificationPageReadModel(
      result.items.map((notification) =>
        NotificationListItemReadModel.fromNotification(notification),
      ),
      result.total,
      page,
      limit,
    );
  }
}
