import { Migration } from '@mikro-orm/migrations';

/**
 * Backfills `order_lines.issued_batches` for orders created before batch
 * allocations were stored on the order line.
 *
 * Orders created by `CreateOrderHandler` recorded the result of
 * `IssueStockCommand` in the audit log `metadata.stock`:
 *   [{ productId, issued: [{ batchId, quantity }] }]
 *
 * Only rows that still have an empty allocation are touched, so running this
 * migration again (or after new orders were stored directly) is safe.
 */
export class Migration20261204130000_backfill_order_line_batches extends Migration {
  override name = 'Migration20261204130000_backfill_order_line_batches';

  override up(): void | Promise<void> {
    this.addSql(`
      update "order_lines" as "ol"
      set "issued_batches" = "source"."issued"
      from (
        select distinct on ("al"."entity_id", "entry"->>'productId')
          "al"."entity_id" as "order_id",
          "entry"->>'productId' as "product_id",
          "entry"->'issued' as "issued"
        from "audit_logs" as "al"
        cross join lateral jsonb_array_elements("al"."metadata"->'stock') as "entry"
        where "al"."entity_type" = 'orders'
          and "al"."action" = 'create'
          and jsonb_typeof("al"."metadata"->'stock') = 'array'
          and "entry" ? 'productId'
          and jsonb_typeof("entry"->'issued') = 'array'
          and jsonb_array_length("entry"->'issued') > 0
        order by
          "al"."entity_id",
          "entry"->>'productId',
          "al"."occurred_at" desc
      ) as "source"
      where "ol"."order_id"::text = "source"."order_id"
        and "ol"."product_id"::text = "source"."product_id"
        and (
          "ol"."issued_batches" is null
          or "ol"."issued_batches" = '[]'::jsonb
        );
    `);
  }

  override down(): void | Promise<void> {
    // Data backfill: deliberately not reversible. Clearing the column would
    // also erase allocations written by the application after this migration.
  }
}
