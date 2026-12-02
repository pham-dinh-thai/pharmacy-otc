import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/postgresql';
import { INotificationsRepository } from '../../domain/notifications.repository';
import { Notification } from '../../domain/notification.aggregate';
import { NotificationMapper } from '../mappers/notification.mapper';

@Injectable()
export class MikroNotificationsRepository implements INotificationsRepository {
  public constructor(private readonly entityManager: EntityManager) {}

  public async create(notification: Notification): Promise<void> {
    const mikroNotification = NotificationMapper.toMikroOrm(notification);

    this.entityManager.persist(mikroNotification);
    await this.entityManager.flush();
  }
}
