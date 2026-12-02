import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RequestPasswordResetCommand } from './request-password-reset.command';
import { Inject } from '@nestjs/common';
import {
  CREATE_OTP_PORT,
  type ICreateOtpPort,
} from '../../ports/create-otp.port';
import { type IOtpStorePort, OTP_STORE_PORT } from '../../ports/otp-store.port';
import { IsUserExistsByEmailCommand } from '../../../../users/application/queries/is-user-exists-by-email/exists-by-email.command';
import { CanNotSendNotificationException } from '../../../../notifications/domain/exceptions/notification.exception';
import { PasswordResetNotifyCommand } from '../../../../notifications/application/commands/password-reset-notify/password-reset-notify.command';

@CommandHandler(RequestPasswordResetCommand)
export class RequestPasswordResetHandler implements ICommandHandler<RequestPasswordResetCommand> {
  public constructor(
    @Inject(CREATE_OTP_PORT)
    private readonly createOtpPort: ICreateOtpPort,

    @Inject(OTP_STORE_PORT)
    private readonly otpStorePort: IOtpStorePort,

    private readonly commandBus: CommandBus,
  ) {}

  public async execute(command: RequestPasswordResetCommand): Promise<void> {
    const isExists = await this.commandBus.execute(
      new IsUserExistsByEmailCommand(command.email),
    );

    if (!isExists) {
      throw new CanNotSendNotificationException(command.email);
    }

    const otp = this.createOtpPort.generateSixDigitsOtp();

    await this.otpStorePort.save(command.email, otp);

    await this.commandBus.execute(
      new PasswordResetNotifyCommand(command.email, otp),
    );
  }
}
