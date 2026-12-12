import { hasPermission, type CurrentUser } from './account';

export type ReportGroupBy = 'day' | 'month';

export type SalesReportSummary = {
  orderCount: number;
  revenue: string;
  shippingRevenue: string;
  cost: string;
  grossProfit: string;
  grossMarginPercent: number;
};

export type SalesReportBucket = SalesReportSummary & {
  period: string;
};

export type SalesReport = {
  from: string;
  to: string;
  groupBy: ReportGroupBy;
  summary: SalesReportSummary;
  buckets: SalesReportBucket[];
};

export type InventoryReportSummary = {
  productCount: number;
  batchCount: number;
  totalQuantity: number;
  stockValue: string;
};

export type InventoryReportItem = {
  productId: string;
  productName: string;
  productSku: string | null;
  totalQuantity: number;
  batchCount: number;
  nearestExpiry: string | null;
  stockValue: string;
};

export type InventoryReport = {
  summary: InventoryReportSummary;
  items: InventoryReportItem[];
  total: number;
  page: number;
  limit: number;
};

export type ExpiryReportSummary = {
  expiredBatches: number;
  expiredQuantity: number;
  expiredValue: string;
  expiringBatches: number;
  expiringQuantity: number;
  expiringValue: string;
};

export type ExpiryReportItem = {
  batchId: string;
  productId: string;
  productName: string;
  productSku: string | null;
  lotNumber: string;
  quantity: number;
  unitCost: string;
  totalCost: string;
  expiresAt: string;
  daysRemaining: number;
};

export type ExpiryReport = {
  days: number;
  summary: ExpiryReportSummary;
  items: ExpiryReportItem[];
  total: number;
  page: number;
  limit: number;
};

export type ReportTab = {
  href: string;
  label: string;
};

export function visibleReportTabs(user: CurrentUser): ReportTab[] {
  const canViewSales =
    user.isSuperAdmin || hasPermission(user, 'reports:view_sales');
  const canViewInventory =
    user.isSuperAdmin || hasPermission(user, 'reports:view_inventory');

  return [
    ...(canViewSales
      ? [{ href: '/reports', label: 'Doanh thu & lợi nhuận' }]
      : []),
    ...(canViewInventory
      ? [
          { href: '/reports/inventory', label: 'Tồn kho & giá trị' },
          { href: '/reports/expiry', label: 'Cận hạn & hết hạn' },
        ]
      : []),
  ];
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const REPORT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** Ngày hôm nay theo múi giờ báo cáo, không phụ thuộc TZ của server. */
export function dateInputValue(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: REPORT_TIME_ZONE,
  }).format(date);
}

export function isValidDateInput(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false;

  const parsed = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/** Mặc định tháng hiện tại; đổi chỗ nếu người dùng nhập ngược. */
export function resolveSalesRange(from: string, to: string): {
  from: string;
  to: string;
} {
  const now = new Date();
  const defaultTo = dateInputValue(now);
  const defaultFrom = `${defaultTo.slice(0, 7)}-01`;
  const resolvedFrom = isValidDateInput(from) ? from : defaultFrom;
  const resolvedTo = isValidDateInput(to) ? to : defaultTo;

  return resolvedFrom <= resolvedTo
    ? { from: resolvedFrom, to: resolvedTo }
    : { from: resolvedTo, to: resolvedFrom };
}

export function parseGroupBy(value: string): ReportGroupBy {
  return value === 'month' ? 'month' : 'day';
}

export function reportPeriodLabel(
  period: string,
  groupBy: ReportGroupBy,
): string {
  if (groupBy === 'month') {
    const [year, month] = period.split('-');

    return `${month}/${year}`;
  }

  const [year, month, day] = period.split('-');

  return `${day}/${month}/${year}`;
}

export function formatReportDate(value: string | null): string {
  if (!value) return '—';

  const [year, month, day] = value.slice(0, 10).split('-');

  return `${day}/${month}/${year}`;
}

export function formatPercent(value: number): string {
  return `${new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  }).format(value)}%`;
}

export function salesExportHref(
  from: string,
  to: string,
  groupBy: ReportGroupBy,
): string {
  const params = new URLSearchParams({ type: 'sales', from, to, groupBy });

  return `/reports/export?${params.toString()}`;
}

export function inventoryExportHref(): string {
  return '/reports/export?type=inventory';
}

export function expiryExportHref(days: number): string {
  const params = new URLSearchParams({
    type: 'expiry',
    days: String(days),
  });

  return `/reports/export?${params.toString()}`;
}
