export type ReportGroupBy = 'day' | 'month';

export type SalesReportFilters = {
  /** Ngày bắt đầu (bao gồm), dạng YYYY-MM-DD. */
  from: string;
  /** Ngày kết thúc (bao gồm), dạng YYYY-MM-DD. */
  to: string;
  groupBy: ReportGroupBy;
};

export type SalesReportBucket = {
  period: string;
  orderCount: number;
  revenue: string;
  shippingRevenue: string;
  cost: string;
};

export type SalesReportData = {
  buckets: SalesReportBucket[];
};

export type ReportPageFilters = {
  limit: number;
  offset: number;
  /** `false` khi xuất toàn bộ dữ liệu ra CSV, bỏ qua limit/offset. */
  paginate?: boolean;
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
  nearestExpiry: Date | null;
  stockValue: string;
};

export type InventoryReportData = {
  summary: InventoryReportSummary;
  items: InventoryReportItem[];
  total: number;
};

export type ExpiryReportFilters = ReportPageFilters & {
  /** Số ngày tới còn được coi là cận hạn. Đã bao gồm hàng đã hết hạn. */
  days: number;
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
  expiresAt: Date;
  daysRemaining: number;
};

export type ExpiryReportData = {
  summary: ExpiryReportSummary;
  items: ExpiryReportItem[];
  total: number;
};

export interface IReportsRepository {
  getSalesReport(filters: SalesReportFilters): Promise<SalesReportData>;
  getInventoryReport(filters: ReportPageFilters): Promise<InventoryReportData>;
  getExpiryReport(filters: ExpiryReportFilters): Promise<ExpiryReportData>;
}

export const REPORTS_REPOSITORY = Symbol('REPORTS_REPOSITORY');
