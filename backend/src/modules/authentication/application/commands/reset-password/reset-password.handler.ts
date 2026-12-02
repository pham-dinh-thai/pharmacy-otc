import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ResetPasswordCommand } from './reset-password.command';
import { Inject } from '@nestjs/common';
import {
  GET_USER_BY_EMAIL_PORT,
  type IGetUserByEmailPort,
} from '../../ports/get-user-by-email.port';
import {
  ACCOUNTS_REPOSITORY,
  type IAccountsRepository,
} from '../../../domain/accounts.repository';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import {
  type IRefreshTokenStorePort,
  REFRESH_TOKEN_STORE_PORT,
} from '../../ports/refresh-token-store.port';
import { RecordAuditLogCommand } from '../../../../audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { recordAuditProps } from '../../../../audit-logs/application/record-audit-log-props';
import { ActorType } from '../../../../audit-logs/domain/enums/actor-type.enum';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { type IOtpStorePort, OTP_STORE_PORT } from '../../ports/otp-store.port';
import {
  NewPasswordConfirmationMismatchException,
  OtpNotFoundOrExpiredException,
} from '../../../domain/exceptions/authentication.exceptions';
import { Account } from '../../../domain/account.aggregate';

@CommandHandler(ResetPasswordCommand)
export class ResetPasswordHandler implements ICommandHandler<ResetPasswordCommand> {
  public constructor(
    @Inject(GET_USER_BY_EMAIL_PORT)
    private readonly getUserByEmailPort: IGetUserByEmailPort,

    @Inject(ACCOUNTS_REPOSITORY)
    private readonly accountsRepository: IAccountsRepository,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,

    @Inject(REFRESH_TOKEN_STORE_PORT)
    private readonly refreshTokenStorePort: IRefreshTokenStorePort,

    @Inject(OTP_STORE_PORT)
    private readonly otpStorePort: IOtpStorePort,

    private readonly commandBus: CommandBus,
  ) {}

  public async execute(command: ResetPasswordCommand): Promise<void> {
    await this.verifyOtp(command.email, command.otp);

    if (command.newPassword !== command.newPasswordConfirmation) {
      throw new NewPasswordConfirmationMismatchException();
    }

    const userId = await this.unitOfWork.run(async () => {
      const user = await this.getUserByEmailPort.execute(command.email);

      if (!user) {
        return null;
      }

      const account = await this.accountsRepository.findByUserId(user.id);

      if (!account || !account.getIsActive()) {
        return null;
      }

      await this.restorePassword(account, command.newPassword);

      await this.recordAudit(
        account,
        user.email,
        command.ip,
        command.userAgent,
      );

      return account.getUserId();
    });

    if (userId) {
      await this.refreshTokenStorePort.revokeAll(userId);
    }

    await this.otpStorePort.delete(command.email);
  }

  private async restorePassword(account: Account, newPassword: string) {
    await account.restorePassword(newPassword);

    await this.accountsRepository.update(account);
  }

  private async recordAudit(
    account: Account,
    email: string,
    userIp: string,
    userAgent: string,
  ) {
    await this.commandBus.execute(
      new RecordAuditLogCommand(
        recordAuditProps(
          {
            actorId: account.getUserId(),
            actorType: ActorType.SYSTEM,
            actorLabel: email,
            userIp: userIp,
            userAgent: userAgent,
          },
          {
            action: 'change_password',
            entityType: EntityType.ACCOUNTS,
            entityId: account.getId(),
            reason: 'password_reset',
          },
        ),
      ),
    );
  }

  private async verifyOtp(email: string, otp: number): Promise<void> {
    const storedOtp = await this.otpStorePort.getOrThrows(email);

    if (storedOtp !== otp) {
      throw new OtpNotFoundOrExpiredException();
    }
  }
}
