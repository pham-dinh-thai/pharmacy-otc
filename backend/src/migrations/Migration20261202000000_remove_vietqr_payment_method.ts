import { Migration } from '@mikro-orm/migrations';

export class Migration20261202000000_remove_vietqr_payment_method extends Migration {
  override name = 'Migration20261202000000_remove_vietqr_payment_method';

  override up(): void | Promise<void> {
    this.addSql(
      `update "checkouts" set "payment_method" = 'sepay' where "payment_method" = 'vietqr';`,
    );
    this.addSql(
      `update "payments" set "provider" = 'sepay' where "provider" = 'vietqr';`,
    );
    this.addSql(
      `alter table "checkouts" drop constraint "checkouts_payment_method_check";`,
    );
    this.addSql(
      `alter table "checkouts" add constraint "checkouts_payment_method_check" check ("payment_method" in ('cod', 'sepay', 'zalopay'));`,
    );
    this.addSql(
      `alter table "payments" drop constraint "payments_provider_check";`,
    );
    this.addSql(
      `alter table "payments" add constraint "payments_provider_check" check ("provider" in ('sepay', 'zalopay'));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "checkouts" drop constraint "checkouts_payment_method_check";`,
    );
    this.addSql(
      `alter table "checkouts" add constraint "checkouts_payment_method_check" check ("payment_method" in ('cod', 'sepay', 'zalopay', 'vietqr'));`,
    );
    this.addSql(
      `alter table "payments" drop constraint "payments_provider_check";`,
    );
    this.addSql(
      `alter table "payments" add constraint "payments_provider_check" check ("provider" in ('sepay', 'zalopay', 'vietqr'));`,
    );
  }
}
