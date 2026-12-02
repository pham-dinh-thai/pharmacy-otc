import { Command } from '@nestjs/cqrs';

export class PasswordResetNotifyCommand extends Command<void> {
  public constructor(
    public readonly email: string,
    public readonly otp: number,
  ) {
    super();
  }
}
