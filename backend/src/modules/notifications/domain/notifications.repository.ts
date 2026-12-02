import { Notification } from './notification.aggregate';

export interface INotificationsRepository {
  create(notification: Notification): Promise<void>;
}

export const NOTIFICATIONS_REPOSITORY = 'INotificationsRepository';
