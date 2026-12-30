import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BatchPage,
  ExpiringBatchAlert,
  FindBatchesFilters,
  FindInventoryAlertsFilters,
  FindInventoryOptions,
  FindInventorySummaryFilters,
  IInventoriesRepository,
  InventoryAlerts,
  InventorySummaryPage,
  LowStockAlert,
} from '../../domain/inventories.repository';
import {
  type FilterQuery,
  ForeignKeyConstraintViolationException,
  LockMode,
  UniqueConstraintViolationException,
} from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { Batch } from '../../domain/batch/batch.entity';
import { Inventory } from '../../domain/inventory.aggregate';
import { MikroBatch } from '../entities/mikro-batch.entity';
import { MikroInventory } from '../entities/mikro-inventory.entity';
import { BatchMapper } from '../mappers/batch.mapper';
import { todayInInventoryZone } from '../../domain/batch/batch-expiry';
import { BatchStatus } from '../../domain/batch/batch-status.enum';
import { likePattern } from '../../../../shared/utils/list-filters';

type LowStockRow = {
  product_id: string;
  name: string;
  sku: string | null;
  total_quantity: number;
  batch_count: number;
  nearest_expiry: string | null;
};

type ExpiringBatchRow = {
  batch_id: string;
  product_id: string;
  name: string;
  sku: string | null;
  lot_number: string;
  quantity: number;
  expires_at: string;
  days_remaining: number;
};

@Injectable()
export class MikroInventoriesRepository implements IInventoriesRepository {
  public constructor(private readonly entityManager: EntityManager) {}

  public async findInventorySummaryPage(
    filters: FindInventorySummaryFilters = {},
  ): Promise<InventorySummaryPage> {
    const where: FilterQuery<MikroInventory> = {
      ...(filters.productId ? { productId: filters.productId } : {}),
    };

    const [rows, total] = await this.entityManager.findAndCount(
      MikroInventory,
      where,
      {
        orderBy: { updatedAt: 'desc' },
        ...(filters.limit !== undefined ? { limit: filters.limit } : {}),
        ...(filters.offset !== undefined ? { offset: filters.offset } : {}),
      },
    );

    return {
      items: rows.map((row) => ({
        productId: row.productId,
        totalQuantity: row.totalQuantity,
        batchCount: row.batchCount,
        nearestExpiry: row.nearestExpiry,
        stockValue: (row.stockValue ?? 0n).toString(),
        updatedAt: row.updatedAt,
      })),
      total,
    };
  }

  public async findAlerts(
    filters: FindInventoryAlertsFilters,
  ): Promise<InventoryAlerts> {
    const [lowStockRows, expiringRows] = await Promise.all([
      this.entityManager.getConnection().execute(
        `with stock as (
           select b.product_id,
                  sum(b.quantity)::int as total_quantity,
                  count(*)::int as batch_count,
                  min(b.expires_at) as nearest_expiry
           from batches b
           where b.quantity > 0
           group by b.product_id
         )
         select p.id as product_id,
                p.name,
                p.sku,
                coalesce(s.total_quantity, 0)::int as total_quantity,
                coalesce(s.batch_count, 0)::int as batch_count,
                s.nearest_expiry
         from products p
         left join stock s on s.product_id = p.id
         where p.deleted_at is null
           and coalesce(s.total_quantity, 0) <= ?
         order by coalesce(s.total_quantity, 0) asc, p.name asc, p.id asc
         limit ?`,
        [filters.threshold, filters.limit],
      ) as Promise<LowStockRow[]>,
      this.entityManager.getConnection().execute(
        `select b.id as batch_id,
                b.product_id,
                p.name,
                p.sku,
                b.lot_number,
                b.quantity,
                b.expires_at,
                (b.expires_at - current_date)::int as days_remaining
         from batches b
         join products p on p.id = b.product_id
         where b.quantity > 0
           and p.deleted_at is null
           and b.expires_at <= current_date + ?::int
         order by b.expires_at asc, p.name asc, b.lot_number asc, b.id asc
         limit ?`,
        [filters.days, filters.limit],
      ) as Promise<ExpiringBatchRow[]>,
    ]);

    return {
      lowStock: lowStockRows.map((row): LowStockAlert => ({
        productId: row.product_id,
        productName: row.name,
        productSku: row.sku,
        totalQuantity: row.total_quantity,
        batchCount: row.batch_count,
        nearestExpiry: row.nearest_expiry ? new Date(row.nearest_expiry) : null,
      })),
      expiringBatches: expiringRows.map((row): ExpiringBatchAlert => ({
        batchId: row.batch_id,
        productId: row.product_id,
        productName: row.name,
        productSku: row.sku,
        lotNumber: row.lot_number,
        quantity: row.quantity,
        expiresAt: new Date(row.expires_at),
        daysRemaining: row.days_remaining,
      })),
    };
  }

  public async syncBatchStatuses(): Promise<void> {
    const today = todayInInventoryZone();
    const connection = this.entityManager.getConnection();

    await connection.execute(
      `update batches
       set status = 'out', updated_at = now()
       where quantity = 0 and status <> 'out'`,
    );
    await connection.execute(
      `update batches
       set status = 'expired', updated_at = now()
       where quantity > 0
         and expires_at < ?::date
         and status <> 'expired'`,
      [today],
    );
    await connection.execute(
      `update batches
       set status = 'active', updated_at = now()
       where quantity > 0
         and expires_at >= ?::date
         and status = 'expired'`,
      [today],
    );
  }

  public async findBatchesPage(
    filters: FindBatchesFilters = {},
  ): Promise<BatchPage> {
    const now = new Date();
    const todayStart = new Date(`${todayInInventoryZone(now)}T00:00:00.000Z`);
    const pattern = likePattern(filters.lotNumber ?? undefined);

    const where: FilterQuery<MikroBatch> = {
      ...(filters.productId ? { productId: filters.productId } : {}),
      ...(pattern ? { lotNumber: { $ilike: pattern } } : {}),
      ...(filters.expiresBefore
        ? { expiresAt: { $lte: filters.expiresBefore } }
        : {}),
    };
    Object.assign(
      where,
      this.effectiveStatusFilter(filters.status, todayStart),
    );

    const [rows, total] = await this.entityManager.findAndCount(
      MikroBatch,
      where,
      {
        orderBy: { expiresAt: 'asc', createdAt: 'asc', id: 'asc' },
        ...(filters.limit !== undefined ? { limit: filters.limit } : {}),
        ...(filters.offset !== undefined ? { offset: filters.offset } : {}),
      },
    );

    return {
      items: rows.map((row) => {
        const batch = BatchMapper.toDomain(row);
        batch.refreshStatus(now);
        return batch;
      }),
      total,
    };
  }

  public async findBatchById(id: string): Promise<Batch | null> {
    const row = await this.entityManager.findOne(MikroBatch, { id });

    if (!row) return null;

    const batch = BatchMapper.toDomain(row);
    batch.refreshStatus();

    return batch;
  }

  /**
   * Lọc theo trạng thái hiệu dụng tại thời điểm đọc (số lượng + hạn dùng) thay vì
   * UPDATE bảng batches trên mỗi GET; cột `status` vẫn được đồng bộ lúc startup
   * và sau mỗi lần nhập/xuất/kiểm kê.
   */
  private effectiveStatusFilter(
    status: BatchStatus | 'all' | undefined,
    todayStart: Date,
  ): FilterQuery<MikroBatch> {
    switch (status) {
      case BatchStatus.OUT:
        return { quantity: 0 };
      case BatchStatus.EXPIRED:
        return { quantity: { $gt: 0 }, expiresAt: { $lt: todayStart } };
      case BatchStatus.ACTIVE:
        return { quantity: { $gt: 0 }, expiresAt: { $gte: todayStart } };
      default:
        return {};
    }
  }

  public async findByProductId(
    productId: string,
    options: FindInventoryOptions = {},
  ): Promise<Inventory | null> {
    const mikroBatches = await this.entityManager.find(
      MikroBatch,
      {
        productId,
      },
      {
        orderBy: { expiresAt: 'asc', createdAt: 'asc', id: 'asc' },
        lockMode: options.forUpdate ? LockMode.PESSIMISTIC_WRITE : undefined,
      },
    );

    if (mikroBatches.length === 0) {
      return null;
    }

    return Inventory.fromPersistent(
      productId,
      mikroBatches.map((mikroBatch) => BatchMapper.toDomain(mikroBatch)),
    );
  }

  public async findByProductIds(
    productIds: string[],
    options: FindInventoryOptions = {},
  ): Promise<Map<string, Inventory>> {
    const uniqueIds = [...new Set(productIds)];
    if (uniqueIds.length === 0) return new Map();

    const mikroBatches = await this.entityManager.find(
      MikroBatch,
      { productId: { $in: uniqueIds } },
      {
        orderBy: {
          productId: 'asc',
          expiresAt: 'asc',
          createdAt: 'asc',
          id: 'asc',
        },
        lockMode: options.forUpdate ? LockMode.PESSIMISTIC_WRITE : undefined,
      },
    );

    const batchesByProduct = new Map<string, Batch[]>();
    for (const mikroBatch of mikroBatches) {
      const list = batchesByProduct.get(mikroBatch.productId) ?? [];
      list.push(BatchMapper.toDomain(mikroBatch));
      batchesByProduct.set(mikroBatch.productId, list);
    }

    return new Map(
      [...batchesByProduct.entries()].map(([productId, batches]) => [
        productId,
        Inventory.fromPersistent(productId, batches),
      ]),
    );
  }

  public async findExistingBatchIds(batchIds: string[]): Promise<Set<string>> {
    const uniqueIds = [...new Set(batchIds)];
    if (uniqueIds.length === 0) return new Set();

    const rows = await this.entityManager.find(
      MikroBatch,
      { id: { $in: uniqueIds } },
      { fields: ['id'] },
    );

    return new Set(rows.map((row) => row.id));
  }

  public async save(inventory: Inventory): Promise<Inventory> {
    await this.saveMany([inventory]);

    return inventory;
  }

  public async saveMany(inventories: Inventory[]): Promise<void> {
    const newsById = new Map<string, Batch>();
    const updatesById = new Map<string, Batch>();

    for (const inventory of inventories) {
      for (const batch of inventory.getNewBatches()) {
        newsById.set(batch.getId(), batch);
      }

      for (const batch of inventory.getUpdatedBatches()) {
        updatesById.set(batch.getId(), batch);
      }
    }

    await this.persistBatchWrites(
      [...newsById.values()],
      [...updatesById.values()].filter((batch) => !newsById.has(batch.getId())),
    );
  }

  public async insertBatches(batches: Batch[]): Promise<void> {
    await this.persistBatchWrites(batches, []);
  }

  /** Ghi toàn bộ lô mới trong 1 insertMany và toàn bộ lô đổi trong 1 câu UPDATE. */
  private async persistBatchWrites(
    news: Batch[],
    updates: Batch[],
  ): Promise<void> {
    if (news.length === 0 && updates.length === 0) return;

    try {
      if (news.length > 0) {
        await this.entityManager.insertMany(
          MikroBatch,
          news.map((batch) => BatchMapper.toMikroOrm(batch)),
        );
      }

      if (updates.length > 0) {
        const valuesList = updates
          .map(() => '(?::uuid, ?::int, ?::text, ?::timestamptz)')
          .join(', ');

        await this.entityManager.execute(
          `update batches as b
           set quantity = v.quantity,
               status = v.status,
               updated_at = v.updated_at
           from (values ${valuesList}) as v(id, quantity, status, updated_at)
           where b.id = v.id`,
          updates.flatMap((batch) => [
            batch.getId(),
            batch.getQuantity(),
            batch.getStatus(),
            batch.getUpdatedAt(),
          ]),
          'run',
        );
      }
    } catch (e) {
      if (e instanceof UniqueConstraintViolationException) {
        throw new ConflictException(
          'Batch already exists for this product and lot number',
        );
      }

      if (e instanceof ForeignKeyConstraintViolationException) {
        throw new NotFoundException('Product not found');
      }

      throw e;
    }
  }
}
