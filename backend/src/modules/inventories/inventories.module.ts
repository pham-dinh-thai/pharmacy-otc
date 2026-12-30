import { Module } from '@nestjs/common';
import { InventoriesController } from './presentation/inventories/inventories.controller';
import { INVENTORIES_REPOSITORY } from './domain/inventories.repository';
import { MikroInventoriesRepository } from './infrastructure/repositories/mikro-inventories.repository';
import { ReceiveStockHandler } from './application/commands/receive-stock/receive-stock.handler';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { MikroBatch } from './infrastructure/entities/mikro-batch.entity';
import { MikroInventory } from './infrastructure/entities/mikro-inventory.entity';
import { ReconcileBatchStockHandler } from './application/commands/reconcile-batch-stock/reconcile-batch-stock.handler';
import { IssueBatchStockHandler } from './application/commands/issue-batch-stock/issue-batch-stock.handler';
import { IssueStockHandler } from './application/commands/issue-stock/issue-stock.handler';
import { IssueStockLinesHandler } from './application/commands/issue-stock-lines/issue-stock-lines.handler';
import { ReceiveStockLinesHandler } from './application/commands/receive-stock-lines/receive-stock-lines.handler';
import { RestockStockHandler } from './application/commands/restock-stock/restock-stock.handler';
import { SecurityModule } from '../../shared/modules/security/security.module';
import { GetInventorySummaryHandler } from './application/queries/get-inventory-summary/get-inventory-summary.handler';
import { GetInventoryAlertsHandler } from './application/queries/get-inventory-alerts/get-inventory-alerts.handler';
import { GetBatchesHandler } from './application/queries/get-batches/get-batches.handler';
import { GetBatchHandler } from './application/queries/get-batch/get-batch.handler';
import { BatchStatusSynchronizer } from './application/services/batch-status-synchronizer';

@Module({
  imports: [
    MikroOrmModule.forFeature([MikroBatch, MikroInventory]),
    SecurityModule,
  ],
  controllers: [InventoriesController],
  providers: [
    { provide: INVENTORIES_REPOSITORY, useClass: MikroInventoriesRepository },
    ReceiveStockHandler,
    ReceiveStockLinesHandler,
    ReconcileBatchStockHandler,
    IssueBatchStockHandler,
    IssueStockHandler,
    IssueStockLinesHandler,
    RestockStockHandler,
    GetInventorySummaryHandler,
    GetInventoryAlertsHandler,
    GetBatchesHandler,
    GetBatchHandler,
    BatchStatusSynchronizer,
  ],
})
export class InventoriesModule {}
