import { BatchStatus } from './batch-status.enum';

/** Múi giờ dùng để xác định "hôm nay" khi so hạn dùng của lô. */
export const INVENTORY_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/**
 * `expires_at` là cột DATE; MikroORM chuẩn hoá về UTC midnight nên lấy phần
 * ngày theo UTC là đúng ngày đã lưu.
 */
export function toDateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Ngày hiện tại dạng YYYY-MM-DD theo giờ Việt Nam. */
export function todayInInventoryZone(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: INVENTORY_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Lô còn dùng được trong đúng ngày hết hạn, chỉ hết hạn từ ngày kế tiếp.
 * So sánh theo ngày nên không phụ thuộc giờ của `expires_at`.
 */
export function isExpiredDate(
  expiresAt: Date,
  now: Date = new Date(),
): boolean {
  return toDateKey(expiresAt) < todayInInventoryZone(now);
}

/** Trạng thái suy ra từ số lượng và hạn dùng; hết số lượng được ưu tiên. */
export function resolveBatchStatus(
  quantity: number,
  expiresAt: Date,
  now: Date = new Date(),
): BatchStatus {
  if (quantity === 0) return BatchStatus.OUT;
  if (isExpiredDate(expiresAt, now)) return BatchStatus.EXPIRED;

  return BatchStatus.ACTIVE;
}
