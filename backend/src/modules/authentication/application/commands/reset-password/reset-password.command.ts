import { Command } from '@nestjs/cqrs';

export class ResetPasswordCommand extends Command<void> {
  public constructor(
    public readonly email: string,
    public readonly otp: number,
    public readonly newPassword: string,
    public readonly newPasswordConfirmation: string,
    public readonly ip: string,
    public readonly userAgent: string,
  ) {
    super();
  }
}
