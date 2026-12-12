export class ExpiryReportSummaryReadModel {
  public constructor(
    public readonly expiredBatches: number,
    public readonly expiredQuantity: number,
    public readonly expiredValue: string,
    public readonly expiringBatches: number,
    public readonly expiringQuantity: number,
    public readonly expiringValue: string,
  ) {}
}

export class ExpiryReportItemReadModel {
  public constructor(
    public readonly batchId: string,
    public readonly productId: string,
    public readonly productName: string,
    public readonly productSku: string | null,
    public readonly lotNumber: string,
    public readonly quantity: number,
    public readonly unitCost: string,
    public readonly totalCost: string,
    public readonly expiresAt: Date,
    public readonly daysRemaining: number,
  ) {}
}

export class ExpiryReportReadModel {
  public constructor(
    public readonly days: number,
    public readonly summary: ExpiryReportSummaryReadModel,
    public readonly items: ExpiryReportItemReadModel[],
    public readonly total: number,
    public readonly page: number,
    public readonly limit: number,
  ) {}
}
