import { Migration } from '@mikro-orm/migrations';

export class Migration20261212153000_sync_batch_statuses extends Migration {
  override name = 'Migration20261212153000_sync_batch_statuses';

  override up(): void | Promise<void> {
    this.addSql(
      `update batches
       set status = 'out'
       where quantity = 0 and status <> 'out';`,
    );
    this.addSql(
      `update batches
       set status = 'expired'
       where quantity > 0
         and expires_at < (now() at time zone 'Asia/Ho_Chi_Minh')::date
         and status <> 'expired';`,
    );
    this.addSql(
      `update batches
       set status = 'active'
       where quantity > 0
         and expires_at >= (now() at time zone 'Asia/Ho_Chi_Minh')::date
         and status = 'expired';`,
    );
    this.addSql(
      `create index "batches_status_expires_idx" on "batches" ("status", "expires_at");`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index if exists "batches_status_expires_idx";`);
  }
}
