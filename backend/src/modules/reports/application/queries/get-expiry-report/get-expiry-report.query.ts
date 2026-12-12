import { Query } from '@nestjs/cqrs';
import { ExpiryReportReadModel } from './expiry-report.read-model';

export class GetExpiryReportQuery extends Query<ExpiryReportReadModel> {
  public readonly days: number;
  public readonly page: number;
  public readonly limit: number;

  public constructor(
    days?: number,
    page?: number,
    limit?: number,
    public readonly paginate = true,
  ) {
    super();
    this.days = Math.min(365, Math.max(1, days ?? 90));
    this.page = Math.max(1, page ?? 1);
    this.limit = Math.min(100, Math.max(1, limit ?? 50));
  }
}
