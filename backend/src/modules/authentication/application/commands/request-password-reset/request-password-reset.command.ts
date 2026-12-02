import { Command } from '@nestjs/cqrs';

export class RequestPasswordResetCommand extends Command<void> {
  public constructor(public readonly email: string) {
    super();
  }
}
