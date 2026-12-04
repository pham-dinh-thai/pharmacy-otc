import { Query } from '@nestjs/cqrs';
import { NotificationReadModel } from './notification.read-model';

export class GetNotificationQuery extends Query<NotificationReadModel> {
  public constructor(public readonly id: string) {
    super();
  }
}
