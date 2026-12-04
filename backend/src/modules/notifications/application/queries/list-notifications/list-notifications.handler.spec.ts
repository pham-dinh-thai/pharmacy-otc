import { describe, expect, it, jest } from '@jest/globals';
import { Notification } from '../../../domain/notification.aggregate';
import { NotificationType } from '../../../domain/enums/notification-type.enum';
import { ListNotificationsHandler } from './list-notifications.handler';
import { ListNotificationsQuery } from './list-notifications.query';

const ID = '0192f5a0-8f4a-7c3e-9b2d-1a2b3c4d5e6f';
const NOW = new Date('2026-12-04T08:00:00.000Z');

const notification = (): Notification =>
  Notification.fromPersistent({
    id: ID,
    type: NotificationType.EMAIL,
    to: 'customer@example.com',
    subject: 'Request password reset',
    text: 'Your otp is 123456',
    createdAt: NOW,
  });

describe('ListNotificationsHandler', () => {
  it('maps filters, page and limit to the repository', async () => {
    const findPage = jest
      .fn<
        (options: unknown) => Promise<{ items: Notification[]; total: number }>
      >()
      .mockResolvedValue({ items: [notification()], total: 1 });
    const handler = new ListNotificationsHandler({ findPage } as never);

    const result = await handler.execute(
      new ListNotificationsQuery({
        search: 'example',
        type: NotificationType.EMAIL,
        from: NOW,
        to: NOW,
        page: 2,
        limit: 10,
      }),
    );

    expect(findPage).toHaveBeenCalledWith({
      search: 'example',
      type: NotificationType.EMAIL,
      from: NOW,
      until: NOW,
      limit: 10,
      offset: 10,
    });
    expect(result).toMatchObject({ total: 1, page: 2, limit: 10 });
    expect(result.items[0]).toMatchObject({
      id: ID,
      type: NotificationType.EMAIL,
      to: 'customer@example.com',
      subject: 'Request password reset',
    });
  });

  it('clamps page and limit before querying', async () => {
    const findPage = jest
      .fn<
        (options: unknown) => Promise<{ items: Notification[]; total: number }>
      >()
      .mockResolvedValue({ items: [], total: 0 });
    const handler = new ListNotificationsHandler({ findPage } as never);

    await handler.execute(new ListNotificationsQuery({ page: 0, limit: 500 }));

    expect(findPage).toHaveBeenCalledWith({
      search: undefined,
      type: undefined,
      from: undefined,
      until: undefined,
      limit: 100,
      offset: 0,
    });
  });
});
