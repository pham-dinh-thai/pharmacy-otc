import { Batch } from './batch/batch.entity';
import { BatchStatus } from './batch/batch-status.enum';
import { Inventory } from './inventory.aggregate';

export type FindInventoryOptions = {
  forUpdate?: boolean;
};

export type FindBatchesFilters = {
  productId?: string | null;
  lotNumber?: string | null;
  status?: BatchStatus | 'all';
  expiresBefore?: Date | null;
  limit?: number;
  offset?: number;
};

export type BatchPage = {
  items: Batch[];
  total: number;
};

export type FindInventorySummaryFilters = {
  productId?: string | null;
  limit?: number;
  offset?: number;
};

export type InventorySummary = {
  productId: string;
  totalQuantity: number;
  batchCount: number;
  nearestExpiry: Date | null;
  stockValue: string;
  updatedAt: Date;
};

export type InventorySummaryPage = {
  items: InventorySummary[];
  total: number;
};

export type FindInventoryAlertsFilters = {
  /** Ngưỡng tồn thấp: sản phẩm có tổng tồn <= ngưỡng sẽ được cảnh báo. */
  threshold: number;
  /** Cửa sổ cận hạn tính từ hôm nay, bao gồm cả lô đã hết hạn. */
  days: number;
  limit: number;
};

export type LowStockAlert = {
  productId: string;
  productName: string;
  productSku: string | null;
  totalQuantity: number;
  batchCount: number;
  nearestExpiry: Date | null;
};

export type ExpiringBatchAlert = {
  batchId: string;
  productId: string;
  productName: string;
  productSku: string | null;
  lotNumber: string;
  quantity: number;
  expiresAt: Date;
  daysRemaining: number;
};

export type InventoryAlerts = {
  lowStock: LowStockAlert[];
  expiringBatches: ExpiringBatchAlert[];
};

export interface IInventoriesRepository {
  findByProductId(
    productId: string,
    options?: FindInventoryOptions,
  ): Promise<Inventory | null>;

  findBatchesPage(filters?: FindBatchesFilters): Promise<BatchPage>;

  findBatchById(id: string): Promise<Batch | null>;

  /** Đồng bộ cột `status` của mọi lô theo số lượng và hạn dùng hiện tại. */
  syncBatchStatuses(): Promise<void>;

  findInventorySummaryPage(
    filters?: FindInventorySummaryFilters,
  ): Promise<InventorySummaryPage>;

  findAlerts(filters: FindInventoryAlertsFilters): Promise<InventoryAlerts>;

  save(inventory: Inventory): Promise<Inventory>;
}

export const INVENTORIES_REPOSITORY = 'IInventoriesRepository';
