import { Notification } from '../../domain/notification.aggregate';
import { MikroNotification } from '../entities/mikro-notification.entity';

export class NotificationMapper {
  public static toMikroOrm(notification: Notification): MikroNotification {
    const mikroNotification = new MikroNotification();

    mikroNotification.id = notification.getId();
    mikroNotification.type = notification.getType();
    mikroNotification.to = notification.getTo();
    mikroNotification.subject = notification.getSubject();
    mikroNotification.text = notification.getText();
    mikroNotification.createdAt = notification.getCreatedAt();

    return mikroNotification;
  }
}
