import { describe, expect, it, jest } from '@jest/globals';
import type { IUnitOfWork } from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { AuditLog } from '../../../domain/audit-log.aggregate';
import type { IAuditLogsRepository } from '../../../domain/audit-logs.repository';
import { EntityType } from '../../../domain/enums/entity-type.enum';
import { RecordAuditLogsCommand } from './record-audit-logs.command';
import { RecordAuditLogsHandler } from './record-audit-logs.handler';

describe('RecordAuditLogsHandler', () => {
  it('creates all audit logs via a single repository createMany inside UoW', async () => {
    const createMany = jest
      .fn<IAuditLogsRepository['createMany']>()
      .mockResolvedValue(undefined);
    const run = jest.fn<IUnitOfWork['run']>((work) => work());
    const handler = new RecordAuditLogsHandler(
      { createMany } as unknown as IAuditLogsRepository,
      { run } as unknown as IUnitOfWork,
    );

    const result = await handler.execute(
      new RecordAuditLogsCommand([
        {
          action: 'issue',
          entityType: EntityType.INVENTORIES,
          entityId: 'p1',
        },
        {
          action: 'issue',
          entityType: EntityType.INVENTORIES,
          entityId: 'p2',
        },
      ]),
    );

    expect(run).toHaveBeenCalledTimes(1);
    expect(createMany).toHaveBeenCalledTimes(1);
    const entities = createMany.mock.calls[0][0] as AuditLog[];
    expect(entities.map((item) => item.getId())).toEqual(result.ids);
    expect(entities.map((item) => item.getEntityId())).toEqual(['p1', 'p2']);
  });

  it('is a no-op for an empty list', async () => {
    const createMany = jest
      .fn<IAuditLogsRepository['createMany']>()
      .mockResolvedValue(undefined);
    const run = jest.fn<IUnitOfWork['run']>((work) => work());
    const handler = new RecordAuditLogsHandler(
      { createMany } as unknown as IAuditLogsRepository,
      { run } as unknown as IUnitOfWork,
    );

    await expect(
      handler.execute(new RecordAuditLogsCommand([])),
    ).resolves.toEqual({ ids: [] });

    expect(run).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
  });
});
