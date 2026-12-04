import { Inject } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RestoreCustomerCommand } from './restore-customer.command';
import {
  CustomerNotFoundException,
  CustomerNotDeletedException,
} from '../../../domain/exceptions/customer.exceptions';
import {
  CUSTOMERS_REPOSITORY,
  type ICustomersRepository,
} from '../../../domain/customers.repository';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { RecordAuditLogCommand } from '../../../../audit-logs/application/commands/record-audit-log/record-audit-log.command';
import { recordAuditProps } from '../../../../audit-logs/application/record-audit-log-props';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { ReactivateUserCommand } from '../../../../users/application/commands/reactivate-user/reactivate-user.command';

@CommandHandler(RestoreCustomerCommand)
export class RestoreCustomerHandler implements ICommandHandler<RestoreCustomerCommand> {
  public constructor(
    @Inject(CUSTOMERS_REPOSITORY)
    private readonly customersRepository: ICustomersRepository,

    private readonly commandBus: CommandBus,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,
  ) {}

  public async execute(
    command: RestoreCustomerCommand,
  ): Promise<{ id: string }> {
    return this.unitOfWork.run(async () => {
      const customer = await this.customersRepository.findByIdIncludingDeleted(
        command.id,
      );

      if (!customer) {
        throw new CustomerNotFoundException(command.id);
      }

      if (!customer.isDeleted()) {
        throw new CustomerNotDeletedException(command.id);
      }

      const deletedAt = customer.getDeletedAt();
      customer.restore();
      await this.customersRepository.update(customer);

      // Restoring the customer also restores its login account. Accounts that
      // were already active stay untouched.
      await this.commandBus.execute(
        new ReactivateUserCommand(customer.getUserId(), command.headers),
      );

      await this.commandBus.execute(
        new RecordAuditLogCommand(
          recordAuditProps(command.headers, {
            action: 'restore',
            entityType: EntityType.CUSTOMERS,
            entityId: customer.getId(),
            before: { deletedAt },
            after: { deletedAt: null },
          }),
        ),
      );

      return { id: customer.getId() };
    });
  }
}
