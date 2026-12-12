import { Module } from '@nestjs/common';
import { GetExpiryReportHandler } from './application/queries/get-expiry-report/get-expiry-report.handler';
import { GetInventoryReportHandler } from './application/queries/get-inventory-report/get-inventory-report.handler';
import { GetSalesReportHandler } from './application/queries/get-sales-report/get-sales-report.handler';
import { REPORTS_REPOSITORY } from './domain/reports.repository';
import { MikroReportsRepository } from './infrastructure/repositories/mikro-reports.repository';
import { ReportsController } from './presentation/reports/reports.controller';
import { SecurityModule } from '../../shared/modules/security/security.module';

@Module({
  imports: [SecurityModule],
  controllers: [ReportsController],
  providers: [
    { provide: REPORTS_REPOSITORY, useClass: MikroReportsRepository },
    GetSalesReportHandler,
    GetInventoryReportHandler,
    GetExpiryReportHandler,
  ],
})
export class ReportsModule {}
