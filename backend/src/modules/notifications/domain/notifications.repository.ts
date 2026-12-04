import { Notification } from './notification.aggregate';
import { NotificationType } from './enums/notification-type.enum';

export type FindNotificationsOptions = {
  search?: string;
  type?: NotificationType;
  from?: Date;
  until?: Date;
  limit: number;
  offset: number;
};

export type NotificationPage = {
  items: Notification[];
  total: number;
};

export interface INotificationsRepository {
  findById(id: string): Promise<Notification | null>;

  findPage(options: FindNotificationsOptions): Promise<NotificationPage>;

  create(notification: Notification): Promise<void>;
}

export const NOTIFICATIONS_REPOSITORY = 'INotificationsRepository';
