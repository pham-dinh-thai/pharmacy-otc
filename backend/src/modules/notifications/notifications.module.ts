import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { EMAIL_PROVIDER_PORT } from './application/ports/email-provider.port';
import { ResendEmailProviderAdapter } from './infrastructure/adapters/resend-email-provider.adapter';
import { NOTIFICATIONS_REPOSITORY } from './domain/notifications.repository';
import { MikroNotification } from './infrastructure/entities/mikro-notification.entity';
import { MikroNotificationsRepository } from './infrastructure/repositories/mikro-notifications.repository';
import { PasswordResetNotifyHandler } from './application/commands/password-reset-notify/password-reset-notify.handler';

@Module({
  imports: [MikroOrmModule.forFeature([MikroNotification])],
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
  ],
})
export class NotificationsModule {}
