export class InventoryReportSummaryReadModel {
  public constructor(
    public readonly productCount: number,
    public readonly batchCount: number,
    public readonly totalQuantity: number,
    public readonly stockValue: string,
  ) {}
}

export class InventoryReportItemReadModel {
  public constructor(
    public readonly productId: string,
    public readonly productName: string,
    public readonly productSku: string | null,
    public readonly totalQuantity: number,
    public readonly batchCount: number,
    public readonly nearestExpiry: Date | null,
    public readonly stockValue: string,
  ) {}
}

export class InventoryReportReadModel {
  public constructor(
    public readonly summary: InventoryReportSummaryReadModel,
    public readonly items: InventoryReportItemReadModel[],
    public readonly total: number,
    public readonly page: number,
    public readonly limit: number,
  ) {}
}
