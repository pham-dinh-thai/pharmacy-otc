import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PasswordResetNotifyCommand } from './password-reset-notify.command';
import { Inject } from '@nestjs/common';
import {
  EMAIL_PROVIDER_PORT,
  type IEmailProviderPort,
} from '../../ports/email-provider.port';
import {
  NOTIFICATIONS_REPOSITORY,
  type INotificationsRepository,
} from '../../../domain/notifications.repository';
import { Notification } from '../../../domain/notification.aggregate';
import { NotificationType } from '../../../domain/enums/notification-type.enum';

@CommandHandler(PasswordResetNotifyCommand)
export class PasswordResetNotifyHandler implements ICommandHandler<PasswordResetNotifyCommand> {
  public constructor(
    @Inject(EMAIL_PROVIDER_PORT)
    private readonly emailProviderPort: IEmailProviderPort,

    @Inject(NOTIFICATIONS_REPOSITORY)
    private readonly notificationsRepository: INotificationsRepository,
  ) {}

  public async execute(command: PasswordResetNotifyCommand): Promise<void> {
    const subject = 'Request password reset';
    const text = `Your otp for request password reset. This otp will expire in 5 minutes: ${command.otp}`;

    await this.emailProviderPort.send({
      to: command.email,
      subject,
      text,
    });

    await this.notificationsRepository.create(
      Notification.create({
        type: NotificationType.EMAIL,
        to: command.email,
        subject,
        text,
      }),
    );
  }
}
