import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsUserExistsByEmailCommand } from './exists-by-email.command';
import { Inject } from '@nestjs/common';
import {
  type IUsersRepository,
  USERS_REPOSITORY,
} from '../../../domain/users.repository';

@CommandHandler(IsUserExistsByEmailCommand)
export class IsUserExistsByEmailHandler implements ICommandHandler<IsUserExistsByEmailCommand> {
  public constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: IUsersRepository,
  ) {}

  public async execute(command: IsUserExistsByEmailCommand): Promise<boolean> {
    return await this.usersRepository.existsByEmail(command.email);
  }
}
