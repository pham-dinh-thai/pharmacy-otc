import { Query } from '@nestjs/cqrs';
import { InventoryAlertsReadModel } from './inventory-alerts.read-model';

export const DEFAULT_LOW_STOCK_THRESHOLD = 10;
export const DEFAULT_EXPIRY_WARNING_DAYS = 30;
export const MAX_ALERT_LIMIT = 200;

export class GetInventoryAlertsQuery extends Query<InventoryAlertsReadModel> {
  public readonly threshold: number;
  public readonly days: number;
  public readonly limit: number;

  public constructor(
    threshold?: number | null,
    days?: number | null,
    limit?: number | null,
  ) {
    super();
    this.threshold = Math.min(
      1000,
      Math.max(1, threshold ?? DEFAULT_LOW_STOCK_THRESHOLD),
    );
    this.days = Math.min(365, Math.max(1, days ?? DEFAULT_EXPIRY_WARNING_DAYS));
    this.limit = Math.min(MAX_ALERT_LIMIT, Math.max(1, limit ?? 50));
  }
}
