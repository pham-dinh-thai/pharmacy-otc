import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  INVENTORIES_REPOSITORY,
  type IInventoriesRepository,
} from '../../../domain/inventories.repository';
import { GetInventoryAlertsQuery } from './get-inventory-alerts.query';
import {
  ExpiringBatchAlertReadModel,
  InventoryAlertsReadModel,
  LowStockAlertReadModel,
} from './inventory-alerts.read-model';

@QueryHandler(GetInventoryAlertsQuery)
export class GetInventoryAlertsHandler implements IQueryHandler<
  GetInventoryAlertsQuery,
  InventoryAlertsReadModel
> {
  public constructor(
    @Inject(INVENTORIES_REPOSITORY)
    private readonly inventoriesRepository: IInventoriesRepository,
  ) {}

  public async execute(
    query: GetInventoryAlertsQuery,
  ): Promise<InventoryAlertsReadModel> {
    const alerts = await this.inventoriesRepository.findAlerts({
      threshold: query.threshold,
      days: query.days,
      limit: query.limit,
    });

    return new InventoryAlertsReadModel(
      query.threshold,
      query.days,
      alerts.lowStock.map(
        (item) =>
          new LowStockAlertReadModel(
            item.productId,
            item.productName,
            item.productSku,
            item.totalQuantity,
            item.batchCount,
            item.nearestExpiry,
          ),
      ),
      alerts.expiringBatches.map(
        (item) =>
          new ExpiringBatchAlertReadModel(
            item.batchId,
            item.productId,
            item.productName,
            item.productSku,
            item.lotNumber,
            item.quantity,
            item.expiresAt,
            item.daysRemaining,
          ),
      ),
    );
  }
}
