export class LowStockAlertReadModel {
  public constructor(
    public readonly productId: string,
    public readonly productName: string,
    public readonly productSku: string | null,
    public readonly totalQuantity: number,
    public readonly batchCount: number,
    public readonly nearestExpiry: Date | null,
  ) {}
}

export class ExpiringBatchAlertReadModel {
  public constructor(
    public readonly batchId: string,
    public readonly productId: string,
    public readonly productName: string,
    public readonly productSku: string | null,
    public readonly lotNumber: string,
    public readonly quantity: number,
    public readonly expiresAt: Date,
    public readonly daysRemaining: number,
  ) {}
}

export class InventoryAlertsReadModel {
  public constructor(
    public readonly threshold: number,
    public readonly days: number,
    public readonly lowStock: LowStockAlertReadModel[],
    public readonly expiringBatches: ExpiringBatchAlertReadModel[],
  ) {}
}
