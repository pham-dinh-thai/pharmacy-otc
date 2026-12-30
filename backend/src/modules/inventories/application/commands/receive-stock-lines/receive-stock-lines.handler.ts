import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Batch } from '../../../domain/batch/batch.entity';
import { resolveBatchStatus } from '../../../domain/batch/batch-expiry';
import { Inventory } from '../../../domain/inventory.aggregate';
import {
  type IInventoriesRepository,
  INVENTORIES_REPOSITORY,
} from '../../../domain/inventories.repository';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import {
  ReceiveStockLinesCommand,
  type ReceiveStockLinesResult,
} from './receive-stock-lines.command';

/**
 * Nhập kho nhiều dòng trong 1 transaction:
 * - Idempotent theo `batchId` đã tồn tại (lọc 1 truy vấn thay vì select cả bảng lô mỗi dòng).
 * - Gom toàn bộ lô mới vào một lệnh `insertMany` duy nhất.
 */
@CommandHandler(ReceiveStockLinesCommand)
export class ReceiveStockLinesHandler implements ICommandHandler<
  ReceiveStockLinesCommand,
  ReceiveStockLinesResult
> {
  public constructor(
    @Inject(INVENTORIES_REPOSITORY)
    private readonly inventoriesRepository: IInventoriesRepository,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,
  ) {}

  public execute(
    command: ReceiveStockLinesCommand,
  ): Promise<ReceiveStockLinesResult> {
    if (command.lines.length === 0) {
      return Promise.resolve({ batchIds: [] });
    }

    return this.unitOfWork.run(async () => {
      const requestedIds = command.lines
        .map((line) => line.batchId)
        .filter((id): id is string => Boolean(id));

      const existingIds =
        await this.inventoriesRepository.findExistingBatchIds(requestedIds);
      const seenIds = new Set<string>();
      const batchIds: string[] = new Array<string>(command.lines.length);
      const pending: {
        index: number;
        line: ReceiveStockLinesCommand['lines'][number];
      }[] = [];

      command.lines.forEach((line, index) => {
        if (
          line.batchId &&
          (existingIds.has(line.batchId) || seenIds.has(line.batchId))
        ) {
          batchIds[index] = line.batchId;
          return;
        }

        if (line.batchId) seenIds.add(line.batchId);
        pending.push({ index, line });
      });

      if (pending.length === 0) {
        return { batchIds };
      }

      const productIds = [
        ...new Set(pending.map(({ line }) => line.productId)),
      ];
      const inventories = new Map(
        await this.inventoriesRepository.findByProductIds(productIds),
      );

      for (const { index, line } of pending) {
        let inventory = inventories.get(line.productId);

        if (!inventory) {
          inventory = Inventory.create(line.productId);
          inventories.set(line.productId, inventory);
        }

        const { batchId } = inventory.addBatch({
          id: line.batchId,
          lotNumber: line.lotNumber,
          productId: line.productId,
          quantity: line.quantity,
          unitCost: line.unitCost,
          status: resolveBatchStatus(line.quantity, line.expiresAt),
          expiresAt: line.expiresAt,
          createdBy: command.createdBy,
        });

        batchIds[index] = batchId;
      }

      const newBatches: Batch[] = [];
      for (const inventory of inventories.values()) {
        newBatches.push(...inventory.getNewBatches());
      }

      await this.inventoriesRepository.insertBatches(newBatches);

      return { batchIds };
    });
  }
}
