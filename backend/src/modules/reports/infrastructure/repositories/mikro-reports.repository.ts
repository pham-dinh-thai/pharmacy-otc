import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import {
  ExpiryReportData,
  ExpiryReportFilters,
  InventoryReportData,
  IReportsRepository,
  ReportPageFilters,
  SalesReportData,
  SalesReportFilters,
} from '../../domain/reports.repository';

/** Múi giờ dùng để chia ngày/tháng cho báo cáo doanh thu. */
const REPORT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

type SalesBucketRow = {
  period: string;
  order_count: number;
  revenue: string;
  shipping_revenue: string;
  cost: string;
};

type InventorySummaryRow = {
  product_count: number;
  batch_count: number;
  total_quantity: number;
  stock_value: string;
};

type InventoryItemRow = {
  product_id: string;
  name: string;
  sku: string | null;
  total_quantity: number;
  batch_count: number;
  nearest_expiry: string | null;
  stock_value: string;
};

type ExpirySummaryRow = {
  expired_batches: number;
  expired_quantity: number;
  expired_value: string;
  expiring_batches: number;
  expiring_quantity: number;
  expiring_value: string;
};

type ExpiryItemRow = {
  batch_id: string;
  product_id: string;
  name: string;
  sku: string | null;
  lot_number: string;
  quantity: number;
  unit_cost: string;
  expires_at: string;
  days_remaining: number;
};

@Injectable()
export class MikroReportsRepository implements IReportsRepository {
  public constructor(private readonly entityManager: EntityManager) {}

  public async getSalesReport(
    filters: SalesReportFilters,
  ): Promise<SalesReportData> {
    // Không join order_lines vào orders cùng lúc với issued_batches để tránh
    // nhân dòng; mỗi order chỉ xuất hiện một lần ở mỗi CTE.
    const rows = (await this.entityManager.getConnection().execute(
      `with scoped_orders as (
         select o.id, o.completed_at, o.shipping_fee
         from orders o
         where o.status = 'completed'
           and o.completed_at is not null
           and o.completed_at >= (?::date::timestamp at time zone '${REPORT_TIME_ZONE}')
           and o.completed_at < (((?::date + 1)::timestamp) at time zone '${REPORT_TIME_ZONE}')
       ),
       order_revenue as (
         select ol.order_id, sum(ol.unit_price * ol.quantity) as revenue
         from order_lines ol
         join scoped_orders o on o.id = ol.order_id
         group by ol.order_id
       ),
       order_cost as (
         select ol.order_id,
                sum(b.unit_cost * (batch_item->>'quantity')::int) as cost
         from order_lines ol
         join scoped_orders o on o.id = ol.order_id
         cross join lateral jsonb_array_elements(ol.issued_batches) as batch_item
         join batches b on b.id = (batch_item->>'batchId')::uuid
         group by ol.order_id
       )
       select
         to_char(
           date_trunc(?, o.completed_at at time zone '${REPORT_TIME_ZONE}'),
           ?
         ) as period,
         count(*)::int as order_count,
         coalesce(sum(r.revenue), 0)::text as revenue,
         coalesce(sum(o.shipping_fee), 0)::text as shipping_revenue,
         coalesce(sum(c.cost), 0)::text as cost
       from scoped_orders o
       left join order_revenue r on r.order_id = o.id
       left join order_cost c on c.order_id = o.id
       group by 1
       order by 1`,
      [
        filters.from,
        filters.to,
        filters.groupBy,
        filters.groupBy === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD',
      ],
    )) as SalesBucketRow[];

    return {
      buckets: rows.map((row) => ({
        period: row.period,
        orderCount: row.order_count,
        revenue: row.revenue,
        shippingRevenue: row.shipping_revenue,
        cost: row.cost,
      })),
    };
  }

  public async getInventoryReport(
    filters: ReportPageFilters,
  ): Promise<InventoryReportData> {
    const stockCte = `with stock as (
       select b.product_id,
              sum(b.quantity)::int as total_quantity,
              count(*)::int as batch_count,
              min(b.expires_at) as nearest_expiry,
              sum(b.quantity * b.unit_cost)::text as stock_value
       from batches b
       join products p on p.id = b.product_id
       where b.quantity > 0
         and p.deleted_at is null
       group by b.product_id
     )`;

    const [summaryRows, itemRows] = await Promise.all([
      this.entityManager.getConnection().execute(
        `${stockCte}
         select count(*)::int as product_count,
                coalesce(sum(batch_count), 0)::int as batch_count,
                coalesce(sum(total_quantity), 0)::int as total_quantity,
                coalesce(sum(stock_value::bigint), 0)::text as stock_value
         from stock`,
      ) as Promise<InventorySummaryRow[]>,
      this.entityManager.getConnection().execute(
        `${stockCte}
         select p.id as product_id,
                p.name,
                p.sku,
                s.total_quantity,
                s.batch_count,
                s.nearest_expiry,
                s.stock_value
         from stock s
         join products p on p.id = s.product_id
         order by s.stock_value::bigint desc, p.name asc, p.id asc${
           filters.paginate === false ? '' : '\n         limit ? offset ?'
         }`,
        filters.paginate === false ? [] : [filters.limit, filters.offset],
      ) as Promise<InventoryItemRow[]>,
    ]);

    const summary = summaryRows[0] ?? {
      product_count: 0,
      batch_count: 0,
      total_quantity: 0,
      stock_value: '0',
    };

    return {
      summary: {
        productCount: summary.product_count,
        batchCount: summary.batch_count,
        totalQuantity: summary.total_quantity,
        stockValue: summary.stock_value,
      },
      items: itemRows.map((row) => ({
        productId: row.product_id,
        productName: row.name,
        productSku: row.sku,
        totalQuantity: row.total_quantity,
        batchCount: row.batch_count,
        nearestExpiry: row.nearest_expiry ? new Date(row.nearest_expiry) : null,
        stockValue: row.stock_value,
      })),
      total: summary.product_count,
    };
  }

  public async getExpiryReport(
    filters: ExpiryReportFilters,
  ): Promise<ExpiryReportData> {
    const scopedBatches = `
      from batches b
      join products p on p.id = b.product_id
      where b.quantity > 0
        and p.deleted_at is null
        and b.expires_at <= current_date + ?::int`;

    const [summaryRows, itemRows] = await Promise.all([
      this.entityManager.getConnection().execute(
        `select
           count(*) filter (where b.expires_at < current_date)::int as expired_batches,
           coalesce(sum(b.quantity) filter (where b.expires_at < current_date), 0)::int as expired_quantity,
           coalesce(sum(b.quantity * b.unit_cost) filter (where b.expires_at < current_date), 0)::text as expired_value,
           count(*) filter (where b.expires_at >= current_date)::int as expiring_batches,
           coalesce(sum(b.quantity) filter (where b.expires_at >= current_date), 0)::int as expiring_quantity,
           coalesce(sum(b.quantity * b.unit_cost) filter (where b.expires_at >= current_date), 0)::text as expiring_value
         ${scopedBatches}`,
        [filters.days],
      ) as Promise<ExpirySummaryRow[]>,
      this.entityManager.getConnection().execute(
        `select b.id as batch_id,
                b.product_id,
                p.name,
                p.sku,
                b.lot_number,
                b.quantity,
                b.unit_cost::text as unit_cost,
                b.expires_at,
                (b.expires_at - current_date)::int as days_remaining
         ${scopedBatches}
         order by b.expires_at asc, p.name asc, b.lot_number asc, b.id asc${
           filters.paginate === false ? '' : '\n         limit ? offset ?'
         }`,
        filters.paginate === false
          ? [filters.days]
          : [filters.days, filters.limit, filters.offset],
      ) as Promise<ExpiryItemRow[]>,
    ]);

    const summary = summaryRows[0] ?? {
      expired_batches: 0,
      expired_quantity: 0,
      expired_value: '0',
      expiring_batches: 0,
      expiring_quantity: 0,
      expiring_value: '0',
    };

    return {
      summary: {
        expiredBatches: summary.expired_batches,
        expiredQuantity: summary.expired_quantity,
        expiredValue: summary.expired_value,
        expiringBatches: summary.expiring_batches,
        expiringQuantity: summary.expiring_quantity,
        expiringValue: summary.expiring_value,
      },
      items: itemRows.map((row) => ({
        batchId: row.batch_id,
        productId: row.product_id,
        productName: row.name,
        productSku: row.sku,
        lotNumber: row.lot_number,
        quantity: row.quantity,
        unitCost: row.unit_cost,
        totalCost: (BigInt(row.unit_cost) * BigInt(row.quantity)).toString(),
        expiresAt: new Date(row.expires_at),
        daysRemaining: row.days_remaining,
      })),
      total: summary.expired_batches + summary.expiring_batches,
    };
  }
}
