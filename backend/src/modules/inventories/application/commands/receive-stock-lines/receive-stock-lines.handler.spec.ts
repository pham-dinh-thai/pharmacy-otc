import { describe, expect, it, jest } from '@jest/globals';
import type { IUnitOfWork } from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { Batch } from '../../../domain/batch/batch.entity';
import { BatchStatus } from '../../../domain/batch/batch-status.enum';
import type { IInventoriesRepository } from '../../../domain/inventories.repository';
import { Inventory } from '../../../domain/inventory.aggregate';
import { ReceiveStockLinesCommand } from './receive-stock-lines.command';
import { ReceiveStockLinesHandler } from './receive-stock-lines.handler';

const PRODUCT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PRODUCT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const BATCH_1 = '11111111-1111-4111-8111-111111111111';
const BATCH_2 = '22222222-2222-4222-8222-222222222222';
const BATCH_3 = '33333333-3333-4333-8333-333333333333';
const EXPIRES_AT = new Date('2030-01-01T00:00:00.000Z');

const existingBatch = (id: string, productId: string): Batch =>
  Batch.create({
    id,
    lotNumber: 'LOT-OLD',
    productId,
    quantity: 5,
    unitCost: '1000',
    status: BatchStatus.ACTIVE,
    expiresAt: EXPIRES_AT,
    createdBy: USER_ID,
  });

describe('ReceiveStockLinesHandler', () => {
  const setup = (
    existingIds: string[],
    inventories: Map<string, Inventory> = new Map(),
  ) => {
    const findExistingBatchIds = jest
      .fn<IInventoriesRepository['findExistingBatchIds']>()
      .mockResolvedValue(new Set(existingIds));
    const findByProductIds = jest
      .fn<IInventoriesRepository['findByProductIds']>()
      .mockResolvedValue(inventories);
    const insertBatches = jest
      .fn<IInventoriesRepository['insertBatches']>()
      .mockResolvedValue(undefined);
    const run = jest.fn<IUnitOfWork['run']>((work) => work());

    const handler = new ReceiveStockLinesHandler(
      {
        findExistingBatchIds,
        findByProductIds,
        insertBatches,
      } as unknown as IInventoriesRepository,
      { run } as unknown as IUnitOfWork,
    );

    return {
      handler,
      findExistingBatchIds,
      findByProductIds,
      insertBatches,
      run,
    };
  };

  const line = (
    overrides: Partial<
      ConstructorParameters<typeof ReceiveStockLinesCommand>[0][number]
    > = {},
  ) => ({
    lotNumber: 'LOT-NEW',
    productId: PRODUCT_A,
    quantity: 10,
    unitCost: '1500',
    expiresAt: EXPIRES_AT,
    ...overrides,
  });

  it('skips existing batch ids and inserts all new batches in one batch write', async () => {
    const { handler, findByProductIds, insertBatches } = setup(
      [BATCH_1],
      new Map([
        [
          PRODUCT_A,
          Inventory.fromPersistent(PRODUCT_A, [
            existingBatch(BATCH_1, PRODUCT_A),
          ]),
        ],
      ]),
    );

    const result = await handler.execute(
      new ReceiveStockLinesCommand(
        [
          line({ lotNumber: 'LOT-OLD', batchId: BATCH_1 }),
          line({ lotNumber: 'LOT-B1', productId: PRODUCT_B, batchId: BATCH_2 }),
          line({ lotNumber: 'LOT-A2', productId: PRODUCT_A, batchId: BATCH_3 }),
        ],
        USER_ID,
      ),
    );

    expect(result).toEqual({ batchIds: [BATCH_1, BATCH_2, BATCH_3] });
    expect(findByProductIds).toHaveBeenCalledTimes(1);
    expect(findByProductIds).toHaveBeenCalledWith(
      expect.arrayContaining([PRODUCT_A, PRODUCT_B]),
    );
    expect(insertBatches).toHaveBeenCalledTimes(1);
    expect(insertBatches.mock.calls[0][0].map((b) => b.getId()).sort()).toEqual(
      [BATCH_2, BATCH_3].sort(),
    );
  });

  it('deduplicates repeated batch ids inside the same request', async () => {
    const { handler, insertBatches } = setup([]);

    const result = await handler.execute(
      new ReceiveStockLinesCommand(
        [line({ batchId: BATCH_2 }), line({ batchId: BATCH_2 })],
        USER_ID,
      ),
    );

    expect(result).toEqual({ batchIds: [BATCH_2, BATCH_2] });
    expect(insertBatches).toHaveBeenCalledTimes(1);
    expect(insertBatches.mock.calls[0][0]).toHaveLength(1);
  });

  it('does not query or insert when every line is idempotent skip or input empty', async () => {
    const { handler, findByProductIds, insertBatches, run } = setup([BATCH_1]);

    await expect(
      handler.execute(new ReceiveStockLinesCommand([], USER_ID)),
    ).resolves.toEqual({
      batchIds: [],
    });
    expect(run).not.toHaveBeenCalled();

    await expect(
      handler.execute(
        new ReceiveStockLinesCommand([line({ batchId: BATCH_1 })], USER_ID),
      ),
    ).resolves.toEqual({ batchIds: [BATCH_1] });

    expect(findByProductIds).not.toHaveBeenCalled();
    expect(insertBatches).not.toHaveBeenCalled();
  });
});
