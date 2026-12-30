import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  type IAuditLogsRepository,
  AUDIT_LOGS_REPOSITORY,
} from '../../../domain/audit-logs.repository';
import { AuditLog } from '../../../domain/audit-log.aggregate';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { RecordAuditLogsCommand } from './record-audit-logs.command';

@CommandHandler(RecordAuditLogsCommand)
export class RecordAuditLogsHandler implements ICommandHandler<
  RecordAuditLogsCommand,
  { ids: string[] }
> {
  public constructor(
    @Inject(AUDIT_LOGS_REPOSITORY)
    private readonly auditLogsRepository: IAuditLogsRepository,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,
  ) {}

  public execute(command: RecordAuditLogsCommand): Promise<{ ids: string[] }> {
    if (command.propsList.length === 0) {
      return Promise.resolve({ ids: [] });
    }

    return this.unitOfWork.run(async () => {
      const auditLogs = command.propsList.map((props) =>
        AuditLog.create(props),
      );

      await this.auditLogsRepository.createMany(auditLogs);

      return { ids: auditLogs.map((auditLog) => auditLog.getId()) };
    });
  }
}
