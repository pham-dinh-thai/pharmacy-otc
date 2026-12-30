import { describe, expect, it, jest } from '@jest/globals';
import { CommandBus } from '@nestjs/cqrs';
import type { IUnitOfWork } from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { systemActorHeaders } from '../../../../../shared/types/actor-headers';
import { RecordAuditLogsCommand } from '../../../../audit-logs/application/commands/record-audit-logs/record-audit-logs.command';
import type { CreateAuditLogProps } from '../../../../audit-logs/domain/audit-log.aggregate';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { Batch } from '../../../domain/batch/batch.entity';
import { BatchStatus } from '../../../domain/batch/batch-status.enum';
import {
  InsufficientStockException,
  InvalidStockQuantityException,
  InventoryNotFoundException,
} from '../../../domain/exceptions/inventory.exceptions';
import type { IInventoriesRepository } from '../../../domain/inventories.repository';
import { Inventory } from '../../../domain/inventory.aggregate';
import { IssueStockLinesCommand } from './issue-stock-lines.command';
import { IssueStockLinesHandler } from './issue-stock-lines.handler';

const PRODUCT_A = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PRODUCT_B = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CREATED_BY = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const BATCH_A1 = '11111111-1111-4111-8111-111111111111';
const BATCH_A2 = '22222222-2222-4222-8222-222222222222';
const BATCH_B1 = '33333333-3333-4333-8333-333333333333';

const headers = { ...systemActorHeaders(), actorId: CREATED_BY };

const makeBatch = (
  id: string,
  productId: string,
  quantity: number,
  expiresAt: string,
  status = BatchStatus.ACTIVE,
): Batch =>
  Batch.create({
    id,
    lotNumber: `LOT-${id.slice(0, 4)}`,
    productId,
    quantity,
    unitCost: '1000',
    status,
    expiresAt: new Date(`${expiresAt}T00:00:00.000Z`),
    createdBy: CREATED_BY,
  });

const setup = (inventories: Map<string, Inventory>) => {
  const findByProductIds = jest
    .fn<IInventoriesRepository['findByProductIds']>()
    .mockResolvedValue(inventories);
  const saveMany = jest
    .fn<IInventoriesRepository['saveMany']>()
    .mockResolvedValue(undefined);
  const run = jest.fn<IUnitOfWork['run']>((work) => work());
  const execute = jest
    .fn<CommandBus['execute']>()
    .mockResolvedValue({ ids: [] });

  const repository = {
    findByProductIds,
    saveMany,
  } as unknown as IInventoriesRepository;
  const handler = new IssueStockLinesHandler(
    repository,
    { execute } as unknown as CommandBus,
    { run } as unknown as IUnitOfWork,
  );

  return { handler, findByProductIds, saveMany, run, execute };
};

describe('IssueStockLinesHandler', () => {
  it('locks products in sorted order and issues FEFO across lines in one save + one audit batch', async () => {
    const invA = Inventory.fromPersistent(PRODUCT_A, [
      makeBatch(BATCH_A2, PRODUCT_A, 10, '2028-01-01'),
      makeBatch(BATCH_A1, PRODUCT_A, 5, '2027-01-01'),
    ]);
    const invB = Inventory.fromPersistent(PRODUCT_B, [
      makeBatch(BATCH_B1, PRODUCT_B, 10, '2027-06-01'),
    ]);
    const { handler, findByProductIds, saveMany, run, execute } = setup(
      new Map([
        [PRODUCT_A, invA],
        [PRODUCT_B, invB],
      ]),
    );

    // Input order B trước A (ngược thứ tự productId) để kiểm chứng thứ tự khoá.
    const result = await handler.execute(
      new IssueStockLinesCommand(
        [
          { productId: PRODUCT_B, quantity: 4 },
          { productId: PRODUCT_A, quantity: 7 },
        ],
        headers,
      ),
    );

    expect(run).toHaveBeenCalledTimes(1);
    expect(findByProductIds).toHaveBeenCalledTimes(1);
    expect(findByProductIds).toHaveBeenCalledWith(
      [PRODUCT_B, PRODUCT_A].sort(),
      {
        forUpdate: true,
      },
    );

    expect(result).toEqual({
      results: [
        { productId: PRODUCT_B, issued: [{ batchId: BATCH_B1, quantity: 4 }] },
        {
          productId: PRODUCT_A,
          issued: [
            { batchId: BATCH_A1, quantity: 5 },
            { batchId: BATCH_A2, quantity: 2 },
          ],
        },
      ],
    });

    expect(saveMany).toHaveBeenCalledTimes(1);
    expect(saveMany.mock.calls[0][0]).toEqual(
      expect.arrayContaining([invA, invB]),
    );

    expect(execute).toHaveBeenCalledTimes(1);
    const auditCommand = execute.mock.calls[0][0];
    expect(auditCommand).toBeInstanceOf(RecordAuditLogsCommand);
    const propsList = (auditCommand as RecordAuditLogsCommand).propsList;
    expect(propsList).toHaveLength(3);
    expect(
      propsList.map((props: CreateAuditLogProps) => props.entityType),
    ).toEqual([
      EntityType.INVENTORIES,
      EntityType.INVENTORIES,
      EntityType.INVENTORIES,
    ]);
    expect(propsList[0]).toMatchObject({
      action: 'issue',
      entityId: PRODUCT_B,
      before: { quantity: 10 },
      after: expect.objectContaining({ batchId: BATCH_B1, quantity: 6 }),
    });
  });

  it('decrements shared batches sequentially when two lines reference the same product', async () => {
    const invA = Inventory.fromPersistent(PRODUCT_A, [
      makeBatch(BATCH_A1, PRODUCT_A, 10, '2027-01-01'),
    ]);
    const { handler, saveMany } = setup(new Map([[PRODUCT_A, invA]]));

    const result = await handler.execute(
      new IssueStockLinesCommand(
        [
          { productId: PRODUCT_A, quantity: 6 },
          { productId: PRODUCT_A, quantity: 4 },
        ],
        headers,
      ),
    );

    expect(result.results).toEqual([
      { productId: PRODUCT_A, issued: [{ batchId: BATCH_A1, quantity: 6 }] },
      { productId: PRODUCT_A, issued: [{ batchId: BATCH_A1, quantity: 4 }] },
    ]);
    expect(invA.getBatches()[0].getQuantity()).toBe(0);
    expect(invA.getBatches()[0].getStatus()).toBe(BatchStatus.OUT);
    expect(saveMany).toHaveBeenCalledTimes(1);
    expect(saveMany.mock.calls[0][0]).toEqual([invA]);
  });

  it('does not save or audit when any line has insufficient stock', async () => {
    const invA = Inventory.fromPersistent(PRODUCT_A, [
      makeBatch(BATCH_A1, PRODUCT_A, 10, '2027-01-01'),
    ]);
    const invB = Inventory.fromPersistent(PRODUCT_B, [
      makeBatch(BATCH_B1, PRODUCT_B, 1, '2027-01-01'),
    ]);
    const { handler, saveMany, execute } = setup(
      new Map([
        [PRODUCT_A, invA],
        [PRODUCT_B, invB],
      ]),
    );

    await expect(
      handler.execute(
        new IssueStockLinesCommand(
          [
            { productId: PRODUCT_A, quantity: 5 },
            { productId: PRODUCT_B, quantity: 3 },
          ],
          headers,
        ),
      ),
    ).rejects.toThrow(InsufficientStockException);

    expect(saveMany).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('throws InventoryNotFoundException when a product has no batches', async () => {
    const { handler, saveMany, execute } = setup(new Map());

    await expect(
      handler.execute(
        new IssueStockLinesCommand(
          [{ productId: PRODUCT_A, quantity: 1 }],
          headers,
        ),
      ),
    ).rejects.toThrow(InventoryNotFoundException);

    expect(saveMany).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects non-positive quantities before opening a transaction', async () => {
    const { handler, run, findByProductIds } = setup(new Map());

    await expect(
      handler.execute(
        new IssueStockLinesCommand(
          [{ productId: PRODUCT_A, quantity: 0 }],
          headers,
        ),
      ),
    ).rejects.toThrow(InvalidStockQuantityException);

    expect(run).not.toHaveBeenCalled();
    expect(findByProductIds).not.toHaveBeenCalled();
  });
});
