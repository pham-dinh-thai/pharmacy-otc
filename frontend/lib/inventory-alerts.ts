export const DEFAULT_LOW_STOCK_THRESHOLD = 10;
export const DEFAULT_EXPIRY_WARNING_DAYS = 30;
export const MAX_ALERT_LIMIT = 200;

export type LowStockAlert = {
  productId: string;
  productName: string;
  productSku: string | null;
  totalQuantity: number;
  batchCount: number;
  nearestExpiry: string | null;
};

export type ExpiringBatchAlert = {
  batchId: string;
  productId: string;
  productName: string;
  productSku: string | null;
  lotNumber: string;
  quantity: number;
  expiresAt: string;
  daysRemaining: number;
};

export type InventoryAlerts = {
  threshold: number;
  days: number;
  lowStock: LowStockAlert[];
  expiringBatches: ExpiringBatchAlert[];
};

function clampInt(
  value: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number(value);

  if (!Number.isInteger(parsed)) return fallback;

  return Math.min(max, Math.max(min, parsed));
}

export function parseLowStockThreshold(value: string): number {
  return clampInt(value, DEFAULT_LOW_STOCK_THRESHOLD, 1, 1000);
}

export function parseExpiryWarningDays(value: string): number {
  return clampInt(value, DEFAULT_EXPIRY_WARNING_DAYS, 1, 365);
}

export function alertsHref(threshold: number, days: number): string {
  const params = new URLSearchParams({
    threshold: String(threshold),
    days: String(days),
  });

  return `/inventories/alerts?${params.toString()}`;
}

export function formatAlertDate(value: string | null): string {
  if (!value) return '—';

  const [year, month, day] = value.slice(0, 10).split('-');

  return `${day}/${month}/${year}`;
}

export function alertExpiryLabel(daysRemaining: number): string {
  if (daysRemaining < 0) {
    return `Quá ${Math.abs(daysRemaining)} ngày`;
  }

  if (daysRemaining === 0) return 'Hết hạn hôm nay';

  return `${daysRemaining} ngày`;
}
