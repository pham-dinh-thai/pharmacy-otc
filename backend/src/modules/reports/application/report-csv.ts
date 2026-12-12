import type { ExpiryReportReadModel } from './queries/get-expiry-report/expiry-report.read-model';
import type { InventoryReportReadModel } from './queries/get-inventory-report/inventory-report.read-model';
import type { SalesReportReadModel } from './queries/get-sales-report/sales-report.read-model';

type CsvValue = string | number | null | undefined;

function csvCell(value: CsvValue): string {
  const text = value === null || value === undefined ? '' : String(value);

  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }

  return text;
}

function buildCsv(headers: readonly string[], rows: CsvValue[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(','));

  // BOM để Excel nhận đúng UTF-8 khi mở file trực tiếp.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function formatDateOnly(value: Date | null): string {
  return value ? value.toISOString().slice(0, 10) : '';
}

export function salesReportCsv(report: SalesReportReadModel): string {
  return buildCsv(
    [
      'Kỳ',
      'Số đơn',
      'Doanh thu',
      'Phí giao hàng',
      'Giá vốn',
      'Lợi nhuận gộp',
      'Tỷ lệ lãi gộp (%)',
    ],
    [
      ...report.buckets.map((bucket) => [
        bucket.period,
        bucket.orderCount,
        bucket.revenue,
        bucket.shippingRevenue,
        bucket.cost,
        bucket.grossProfit,
        bucket.grossMarginPercent,
      ]),
      [
        'Tổng',
        report.summary.orderCount,
        report.summary.revenue,
        report.summary.shippingRevenue,
        report.summary.cost,
        report.summary.grossProfit,
        report.summary.grossMarginPercent,
      ],
    ],
  );
}

export function inventoryReportCsv(report: InventoryReportReadModel): string {
  return buildCsv(
    [
      'Sản phẩm',
      'SKU',
      'Tổng tồn',
      'Số lô',
      'Hạn dùng gần nhất',
      'Giá trị tồn',
    ],
    report.items.map((item) => [
      item.productName,
      item.productSku,
      item.totalQuantity,
      item.batchCount,
      formatDateOnly(item.nearestExpiry),
      item.stockValue,
    ]),
  );
}

export function expiryReportCsv(report: ExpiryReportReadModel): string {
  return buildCsv(
    [
      'Sản phẩm',
      'SKU',
      'Số lô',
      'Số lượng',
      'Đơn giá nhập',
      'Giá trị',
      'Hạn dùng',
      'Còn lại (ngày)',
      'Trạng thái',
    ],
    report.items.map((item) => [
      item.productName,
      item.productSku,
      item.lotNumber,
      item.quantity,
      item.unitCost,
      item.totalCost,
      formatDateOnly(item.expiresAt),
      item.daysRemaining,
      item.daysRemaining < 0 ? 'Hết hạn' : 'Cận hạn',
    ]),
  );
}
