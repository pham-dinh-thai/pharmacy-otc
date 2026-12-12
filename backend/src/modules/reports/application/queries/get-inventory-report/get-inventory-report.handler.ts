import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  REPORTS_REPOSITORY,
  type IReportsRepository,
} from '../../../domain/reports.repository';
import { GetInventoryReportQuery } from './get-inventory-report.query';
import {
  InventoryReportItemReadModel,
  InventoryReportReadModel,
  InventoryReportSummaryReadModel,
} from './inventory-report.read-model';

@QueryHandler(GetInventoryReportQuery)
export class GetInventoryReportHandler implements IQueryHandler<
  GetInventoryReportQuery,
  InventoryReportReadModel
> {
  public constructor(
    @Inject(REPORTS_REPOSITORY)
    private readonly reportsRepository: IReportsRepository,
  ) {}

  public async execute(
    query: GetInventoryReportQuery,
  ): Promise<InventoryReportReadModel> {
    const data = await this.reportsRepository.getInventoryReport({
      limit: query.limit,
      offset: (query.page - 1) * query.limit,
      paginate: query.paginate,
    });

    return new InventoryReportReadModel(
      new InventoryReportSummaryReadModel(
        data.summary.productCount,
        data.summary.batchCount,
        data.summary.totalQuantity,
        data.summary.stockValue,
      ),
      data.items.map(
        (item) =>
          new InventoryReportItemReadModel(
            item.productId,
            item.productName,
            item.productSku,
            item.totalQuantity,
            item.batchCount,
            item.nearestExpiry,
            item.stockValue,
          ),
      ),
      data.total,
      query.page,
      query.limit,
    );
  }
}
