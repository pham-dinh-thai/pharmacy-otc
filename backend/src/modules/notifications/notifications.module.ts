import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { PasswordResetNotifyHandler } from './application/commands/password-reset-notify/password-reset-notify.handler';
import { GetNotificationHandler } from './application/queries/get-notification/get-notification.handler';
import { ListNotificationsHandler } from './application/queries/list-notifications/list-notifications.handler';
import { EMAIL_PROVIDER_PORT } from './application/ports/email-provider.port';
import { NOTIFICATIONS_REPOSITORY } from './domain/notifications.repository';
import { ResendEmailProviderAdapter } from './infrastructure/adapters/resend-email-provider.adapter';
import { MikroNotification } from './infrastructure/entities/mikro-notification.entity';
import { MikroNotificationsRepository } from './infrastructure/repositories/mikro-notifications.repository';
import { NotificationsController } from './presentation/notifications/notifications.controller';
import { SecurityModule } from '../../shared/modules/security/security.module';

@Module({
  imports: [MikroOrmModule.forFeature([MikroNotification]), SecurityModule],
  controllers: [NotificationsController],
  providers: [
    {
      provide: EMAIL_PROVIDER_PORT,
      useClass: ResendEmailProviderAdapter,
    },
    {
      provide: NOTIFICATIONS_REPOSITORY,
      useClass: MikroNotificationsRepository,
    },
    PasswordResetNotifyHandler,
    GetNotificationHandler,
    ListNotificationsHandler,
  ],
})
export class NotificationsModule {}
