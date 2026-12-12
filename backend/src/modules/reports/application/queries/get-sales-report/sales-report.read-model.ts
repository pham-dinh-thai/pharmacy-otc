export class SalesReportSummaryReadModel {
  public constructor(
    public readonly orderCount: number,
    public readonly revenue: string,
    public readonly shippingRevenue: string,
    public readonly cost: string,
    public readonly grossProfit: string,
    public readonly grossMarginPercent: number,
  ) {}
}

export class SalesReportBucketReadModel {
  public constructor(
    public readonly period: string,
    public readonly orderCount: number,
    public readonly revenue: string,
    public readonly shippingRevenue: string,
    public readonly cost: string,
    public readonly grossProfit: string,
    public readonly grossMarginPercent: number,
  ) {}
}

export class SalesReportReadModel {
  public constructor(
    public readonly from: string,
    public readonly to: string,
    public readonly groupBy: 'day' | 'month',
    public readonly summary: SalesReportSummaryReadModel,
    public readonly buckets: SalesReportBucketReadModel[],
  ) {}
}
