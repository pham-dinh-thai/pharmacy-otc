import { Command } from '@nestjs/cqrs';
import type { CreateAuditLogProps } from '../../../domain/audit-log.aggregate';

export class RecordAuditLogsCommand extends Command<{ ids: string[] }> {
  public constructor(public readonly propsList: CreateAuditLogProps[]) {
    super();
  }
}
