import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  REPORTS_REPOSITORY,
  type IReportsRepository,
} from '../../../domain/reports.repository';
import { GetExpiryReportQuery } from './get-expiry-report.query';
import {
  ExpiryReportItemReadModel,
  ExpiryReportReadModel,
  ExpiryReportSummaryReadModel,
} from './expiry-report.read-model';

@QueryHandler(GetExpiryReportQuery)
export class GetExpiryReportHandler implements IQueryHandler<
  GetExpiryReportQuery,
  ExpiryReportReadModel
> {
  public constructor(
    @Inject(REPORTS_REPOSITORY)
    private readonly reportsRepository: IReportsRepository,
  ) {}

  public async execute(
    query: GetExpiryReportQuery,
  ): Promise<ExpiryReportReadModel> {
    const data = await this.reportsRepository.getExpiryReport({
      days: query.days,
      limit: query.limit,
      offset: (query.page - 1) * query.limit,
      paginate: query.paginate,
    });

    return new ExpiryReportReadModel(
      query.days,
      new ExpiryReportSummaryReadModel(
        data.summary.expiredBatches,
        data.summary.expiredQuantity,
        data.summary.expiredValue,
        data.summary.expiringBatches,
        data.summary.expiringQuantity,
        data.summary.expiringValue,
      ),
      data.items.map(
        (item) =>
          new ExpiryReportItemReadModel(
            item.batchId,
            item.productId,
            item.productName,
            item.productSku,
            item.lotNumber,
            item.quantity,
            item.unitCost,
            item.totalCost,
            item.expiresAt,
            item.daysRemaining,
          ),
      ),
      data.total,
      query.page,
      query.limit,
    );
  }
}
