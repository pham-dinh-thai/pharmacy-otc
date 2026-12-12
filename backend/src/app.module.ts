import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import mikroOrmConfig from '../mikro-orm.config';
import { OrdersModule } from './modules/orders/orders.module';
import { ProductsModule } from './modules/products/products.module';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { InventoriesModule } from './modules/inventories/inventories.module';
import { GoodsReceiptsModule } from './modules/goods-receipts/goods-receipts.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { UsersModule } from './modules/users/users.module';
import { AuthenticationModule } from './modules/authentication/authentication.module';
import { CustomersModule } from './modules/customers/customers.module';
import { RedisModule } from '@nestjs-modules/ioredis';
import { AuthorizationModule } from './modules/authorization/authorization.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { UnitOfWorkModule } from './shared/modules/unit-of-work/unit-of-work.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { EmployeesModule } from './modules/employees/employees.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { StorefrontModule } from './modules/storefront/storefront.module';
import { CartsModule } from './modules/carts/carts.module';
import { CheckoutsModule } from './modules/checkouts/checkouts.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../.env',
    }),
    OrdersModule,
    ProductsModule,
    MikroOrmModule.forRoot(mikroOrmConfig),
    CqrsModule.forRoot(),
    UnitOfWorkModule,
    InventoriesModule,
    GoodsReceiptsModule,
    SuppliersModule,
    UsersModule,
    AuthenticationModule,
    CustomersModule,
    RedisModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'single',
        options: {
          password: config.getOrThrow<string>('REDIS_PASSWORD'),
          host: config.getOrThrow<string>('REDIS_HOST'),
          port: config.getOrThrow<number>('REDIS_PORT'),
        },
      }),
    }),
    AuthorizationModule,
    AuditLogsModule,
    ExpensesModule,
    EmployeesModule,
    DepartmentsModule,
    CategoriesModule,
    UploadsModule,
    StorefrontModule,
    CartsModule,
    CheckoutsModule,
    PaymentsModule,
    NotificationsModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
