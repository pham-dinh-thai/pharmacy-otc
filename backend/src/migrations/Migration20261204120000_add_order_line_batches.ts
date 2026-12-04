import { Migration } from '@mikro-orm/migrations';

export class Migration20261204120000_add_order_line_batches extends Migration {
  override name = 'Migration20261204120000_add_order_line_batches';

  override up(): void | Promise<void> {
    this.addSql(
      `alter table "order_lines" add column "issued_batches" jsonb not null default '[]'::jsonb;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "order_lines" drop column if exists "issued_batches";`,
    );
  }
}
