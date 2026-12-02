import { Migration } from '@mikro-orm/migrations';

export class Migration20261203000000_add_notifications extends Migration {
  override name = 'Migration20261203000000_add_notifications';

  override up(): void | Promise<void> {
    this.addSql(
      `create table "notifications" ("id" uuid not null, "type" text not null, "to" varchar(255) not null, "subject" varchar(255) not null, "text" text not null, "created_at" timestamptz not null, primary key ("id"));`,
    );
    this.addSql(
      `alter table "notifications" add constraint "notifications_type_check" check ("type" in ('email', 'sms'));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "notifications" cascade;`);
  }
}
