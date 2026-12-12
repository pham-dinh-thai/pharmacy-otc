import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  REPORTS_REPOSITORY,
  type IReportsRepository,
} from '../../../domain/reports.repository';
import { grossMarginPercent, sumMoney } from '../../report-math';
import { GetSalesReportQuery } from './get-sales-report.query';
import {
  SalesReportBucketReadModel,
  SalesReportReadModel,
  SalesReportSummaryReadModel,
} from './sales-report.read-model';

@QueryHandler(GetSalesReportQuery)
export class GetSalesReportHandler implements IQueryHandler<
  GetSalesReportQuery,
  SalesReportReadModel
> {
  public constructor(
    @Inject(REPORTS_REPOSITORY)
    private readonly reportsRepository: IReportsRepository,
  ) {}

  public async execute(
    query: GetSalesReportQuery,
  ): Promise<SalesReportReadModel> {
    const data = await this.reportsRepository.getSalesReport({
      from: query.from,
      to: query.to,
      groupBy: query.groupBy,
    });

    const buckets = data.buckets.map((bucket) => {
      const revenue = BigInt(bucket.revenue);
      const cost = BigInt(bucket.cost);
      const grossProfit = revenue - cost;

      return new SalesReportBucketReadModel(
        bucket.period,
        bucket.orderCount,
        bucket.revenue,
        bucket.shippingRevenue,
        bucket.cost,
        grossProfit.toString(),
        grossMarginPercent(grossProfit, revenue),
      );
    });

    const revenue = sumMoney(buckets.map((bucket) => bucket.revenue));
    const cost = sumMoney(buckets.map((bucket) => bucket.cost));
    const shippingRevenue = sumMoney(
      buckets.map((bucket) => bucket.shippingRevenue),
    );
    const grossProfit = revenue - cost;

    return new SalesReportReadModel(
      query.from,
      query.to,
      query.groupBy,
      new SalesReportSummaryReadModel(
        buckets.reduce((total, bucket) => total + bucket.orderCount, 0),
        revenue.toString(),
        shippingRevenue.toString(),
        cost.toString(),
        grossProfit.toString(),
        grossMarginPercent(grossProfit, revenue),
      ),
      buckets,
    );
  }
}
