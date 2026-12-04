import { Notification } from '../../../domain/notification.aggregate';
import { NotificationType } from '../../../domain/enums/notification-type.enum';

export class NotificationListItemReadModel {
  public constructor(
    public readonly id: string,
    public readonly type: NotificationType,
    public readonly to: string,
    public readonly subject: string,
    public readonly text: string,
    public readonly createdAt: Date,
  ) {}

  public static fromNotification(
    notification: Notification,
  ): NotificationListItemReadModel {
    return new NotificationListItemReadModel(
      notification.getId(),
      notification.getType(),
      notification.getTo(),
      notification.getSubject(),
      notification.getText(),
      notification.getCreatedAt(),
    );
  }
}
