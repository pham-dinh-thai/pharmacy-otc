import { Query } from '@nestjs/cqrs';
import { InventoryReportReadModel } from './inventory-report.read-model';

export class GetInventoryReportQuery extends Query<InventoryReportReadModel> {
  public readonly page: number;
  public readonly limit: number;

  public constructor(
    page?: number,
    limit?: number,
    public readonly paginate = true,
  ) {
    super();
    this.page = Math.max(1, page ?? 1);
    this.limit = Math.min(100, Math.max(1, limit ?? 20));
  }
}
