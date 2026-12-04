import { Injectable } from '@nestjs/common';
import { EntityManager, FilterQuery } from '@mikro-orm/postgresql';
import {
  type FindNotificationsOptions,
  type INotificationsRepository,
  type NotificationPage,
} from '../../domain/notifications.repository';
import { Notification } from '../../domain/notification.aggregate';
import { likePattern } from '../../../../shared/utils/list-filters';
import { NotificationMapper } from '../mappers/notification.mapper';
import { MikroNotification } from '../entities/mikro-notification.entity';

@Injectable()
export class MikroNotificationsRepository implements INotificationsRepository {
  public constructor(private readonly entityManager: EntityManager) {}

  public async findById(id: string): Promise<Notification | null> {
    const mikroNotification = await this.entityManager.findOne(
      MikroNotification,
      { id },
    );

    return mikroNotification
      ? NotificationMapper.toDomain(mikroNotification)
      : null;
  }

  public async findPage(
    options: FindNotificationsOptions,
  ): Promise<NotificationPage> {
    const where: FilterQuery<MikroNotification> = {};
    const pattern = likePattern(options.search);

    if (options.type !== undefined) {
      where.type = options.type;
    }

    if (pattern) {
      where.$or = [
        { to: { $ilike: pattern } },
        { subject: { $ilike: pattern } },
      ];
    }

    if (options.from || options.until) {
      where.createdAt = {
        ...(options.from ? { $gte: options.from } : {}),
        ...(options.until ? { $lte: options.until } : {}),
      };
    }

    const [items, total] = await this.entityManager.findAndCount(
      MikroNotification,
      where,
      {
        orderBy: { createdAt: 'desc', id: 'desc' },
        limit: options.limit,
        offset: options.offset,
      },
    );

    return {
      items: items.map((mikroNotification) =>
        NotificationMapper.toDomain(mikroNotification),
      ),
      total,
    };
  }

  public async create(notification: Notification): Promise<void> {
    const mikroNotification = NotificationMapper.toMikroOrm(notification);

    this.entityManager.persist(mikroNotification);
    await this.entityManager.flush();
  }
}
