import { Inject } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  type IUnitOfWork,
  UNIT_OF_WORK,
} from '../../../../../shared/modules/unit-of-work/unit-of-work';
import { RecordAuditLogsCommand } from '../../../../audit-logs/application/commands/record-audit-logs/record-audit-logs.command';
import { recordAuditProps } from '../../../../audit-logs/application/record-audit-log-props';
import type { CreateAuditLogProps } from '../../../../audit-logs/domain/audit-log.aggregate';
import { EntityType } from '../../../../audit-logs/domain/enums/entity-type.enum';
import { StockQuantity } from '../../../domain/batch/value-objects/stock-quantity.value-object';
import { InventoryNotFoundException } from '../../../domain/exceptions/inventory.exceptions';
import {
  type IInventoriesRepository,
  INVENTORIES_REPOSITORY,
} from '../../../domain/inventories.repository';
import type { Inventory } from '../../../domain/inventory.aggregate';
import type { IssueStockResult } from '../issue-stock/issue-stock.command';
import { selectFefoAllocations } from '../issue-stock/fefo-allocation';
import {
  IssueStockLinesCommand,
  type IssueStockLinesResult,
} from './issue-stock-lines.command';

/**
 * Xuất kho nhiều dòng trong một lần khoá + ghi DB:
 * - Khoá lô theo thứ tự productId tăng dần (tránh deadlock khi đơn chứa chung sản phẩm).
 * - FEFO tính trên domain Inventory, giữ nguyên bất biến tồn kho và lô hết hạn/hết hàng.
 * - Gom mọi thay đổi số lượng vào 1 UPDATE (unnest) và mọi audit vào 1 INSERT.
 */
@CommandHandler(IssueStockLinesCommand)
export class IssueStockLinesHandler implements ICommandHandler<
  IssueStockLinesCommand,
  IssueStockLinesResult
> {
  public constructor(
    @Inject(INVENTORIES_REPOSITORY)
    private readonly inventoriesRepository: IInventoriesRepository,

    private readonly commandBus: CommandBus,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: IUnitOfWork,
  ) {}

  public async execute(
    command: IssueStockLinesCommand,
  ): Promise<IssueStockLinesResult> {
    for (const line of command.lines) {
      StockQuantity.assertPositive(line.quantity, 'Issue quantity');
    }

    if (command.lines.length === 0) {
      return { results: [] };
    }

    const productIds = [
      ...new Set(command.lines.map((line) => line.productId)),
    ].sort();

    return this.unitOfWork.run(async () => {
      const inventories = await this.inventoriesRepository.findByProductIds(
        productIds,
        { forUpdate: true },
      );

      const now = new Date();
      const touchedInventories = new Map<string, Inventory>();
      const auditPropsList: CreateAuditLogProps[] = [];
      const results: IssueStockResult[] = [];

      for (const line of command.lines) {
        const inventory = inventories.get(line.productId);

        if (!inventory) {
          throw new InventoryNotFoundException(line.productId);
        }

        const allocations = selectFefoAllocations(
          inventory.getBatches(),
          line.quantity,
          now,
        );

        const issued: IssueStockResult['issued'] = [];

        for (const { batch, quantity, beforeQuantity } of allocations) {
          const afterQuantity = inventory.issueStock(batch.getId(), quantity);
          touchedInventories.set(line.productId, inventory);

          auditPropsList.push(
            recordAuditProps(command.headers, {
              action: 'issue',
              entityType: EntityType.INVENTORIES,
              entityId: line.productId,
              before: { quantity: beforeQuantity },
              after: {
                productId: line.productId,
                batchId: batch.getId(),
                lotNumber: batch.getLotNumber(),
                quantity: afterQuantity,
                unitCost: batch.getUnitCost(),
                status: batch.getStatus(),
                expiresAt: batch.getExpiresAt().toISOString(),
              },
              metadata: { batchId: batch.getId() },
            }),
          );

          issued.push({ batchId: batch.getId(), quantity });
        }

        results.push({ productId: line.productId, issued });
      }

      await this.inventoriesRepository.saveMany([
        ...touchedInventories.values(),
      ]);

      await this.commandBus.execute(new RecordAuditLogsCommand(auditPropsList));

      return { results };
    });
  }
}
