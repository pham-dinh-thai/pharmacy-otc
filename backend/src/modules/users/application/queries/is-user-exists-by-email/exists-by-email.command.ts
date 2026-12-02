import { Command } from '@nestjs/cqrs';

export class IsUserExistsByEmailCommand extends Command<boolean> {
  public constructor(public readonly email: string) {
    super();
  }
}
