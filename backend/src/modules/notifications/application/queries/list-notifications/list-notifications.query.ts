import { Query } from '@nestjs/cqrs';
import { NotificationType } from '../../../domain/enums/notification-type.enum';
import { NotificationPageReadModel } from './notification-page.read-model';

export type ListNotificationsQueryProps = {
  search?: string;
  type?: NotificationType;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
};

export class ListNotificationsQuery extends Query<NotificationPageReadModel> {
  public readonly page: number;
  public readonly limit: number;

  public constructor(
    public readonly filters: ListNotificationsQueryProps = {},
  ) {
    super();

    this.page = Math.max(1, filters.page ?? 1);
    this.limit = Math.min(100, Math.max(1, filters.limit ?? 20));
  }
}
