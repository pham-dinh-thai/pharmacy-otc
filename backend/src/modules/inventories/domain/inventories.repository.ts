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

  /** Gom lô của nhiều sản phẩm trong một truy vấn (khoá FOR UPDATE nếu bật), map theo productId. */
  findByProductIds(
    productIds: string[],
    options?: FindInventoryOptions,
  ): Promise<Map<string, Inventory>>;

  /** Trả về các batchId đã tồn tại trong bảng batches. */
  findExistingBatchIds(batchIds: string[]): Promise<Set<string>>;

  findBatchesPage(filters?: FindBatchesFilters): Promise<BatchPage>;

  findBatchById(id: string): Promise<Batch | null>;

  /** Đồng bộ cột `status` của mọi lô theo số lượng và hạn dùng hiện tại. */
  syncBatchStatuses(): Promise<void>;

  findInventorySummaryPage(
    filters?: FindInventorySummaryFilters,
  ): Promise<InventorySummaryPage>;

  findAlerts(filters: FindInventoryAlertsFilters): Promise<InventoryAlerts>;

  save(inventory: Inventory): Promise<Inventory>;

  /** Ghi lô mới (insertMany) và lô cập nhật (1 câu UPDATE gom nhóm) cho nhiều inventory. */
  saveMany(inventories: Inventory[]): Promise<void>;

  insertBatches(batches: Batch[]): Promise<void>;
}

export const INVENTORIES_REPOSITORY = 'IInventoriesRepository';
