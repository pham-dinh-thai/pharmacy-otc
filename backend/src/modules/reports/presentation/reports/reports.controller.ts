import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { type Response } from 'express';
import { AuthGuard } from '../../../../shared/modules/security/auth.guard';
import { PermissionsGuard } from '../../../../shared/modules/security/permissions.guard';
import { RequirePermissions } from '../../../../shared/modules/security/require-permissions.decorator';
import {
  expiryReportCsv,
  inventoryReportCsv,
  salesReportCsv,
} from '../../application/report-csv';
import { GetExpiryReportQuery } from '../../application/queries/get-expiry-report/get-expiry-report.query';
import type { ExpiryReportReadModel } from '../../application/queries/get-expiry-report/expiry-report.read-model';
import { GetInventoryReportQuery } from '../../application/queries/get-inventory-report/get-inventory-report.query';
import type { InventoryReportReadModel } from '../../application/queries/get-inventory-report/inventory-report.read-model';
import { GetSalesReportQuery } from '../../application/queries/get-sales-report/get-sales-report.query';
import type { SalesReportReadModel } from '../../application/queries/get-sales-report/sales-report.read-model';
import { ExpiryReportRequest } from './requests/expiry-report.request';
import { InventoryReportRequest } from './requests/inventory-report.request';
import { SalesReportRequest } from './requests/sales-report.request';

@Controller('reports')
@UseGuards(AuthGuard, PermissionsGuard)
export class ReportsController {
  public constructor(private readonly queryBus: QueryBus) {}

  @Get('sales')
  @RequirePermissions(['reports:view_sales'])
  public getSalesReport(
    @Query() request: SalesReportRequest,
  ): Promise<SalesReportReadModel> {
    return this.queryBus.execute(
      new GetSalesReportQuery(request.from, request.to, request.groupBy),
    );
  }

  @Get('inventory')
  @RequirePermissions(['reports:view_inventory'])
  public getInventoryReport(
    @Query() request: InventoryReportRequest,
  ): Promise<InventoryReportReadModel> {
    return this.queryBus.execute(
      new GetInventoryReportQuery(request.page, request.limit),
    );
  }

  @Get('expiry')
  @RequirePermissions(['reports:view_inventory'])
  public getExpiryReport(
    @Query() request: ExpiryReportRequest,
  ): Promise<ExpiryReportReadModel> {
    return this.queryBus.execute(
      new GetExpiryReportQuery(request.days, request.page, request.limit),
    );
  }

  @Get('sales/export')
  @RequirePermissions(['reports:export'])
  public async exportSalesReport(
    @Query() request: SalesReportRequest,
    @Res() response: Response,
  ): Promise<void> {
    const report = await this.queryBus.execute<
      GetSalesReportQuery,
      SalesReportReadModel
    >(new GetSalesReportQuery(request.from, request.to, request.groupBy));

    this.sendCsv(
      response,
      `sales-report-${report.from}-${report.to}.csv`,
      salesReportCsv(report),
    );
  }

  @Get('inventory/export')
  @RequirePermissions(['reports:export'])
  public async exportInventoryReport(@Res() response: Response): Promise<void> {
    const report = await this.queryBus.execute<
      GetInventoryReportQuery,
      InventoryReportReadModel
    >(new GetInventoryReportQuery(1, 1, false));

    this.sendCsv(response, 'inventory-report.csv', inventoryReportCsv(report));
  }

  @Get('expiry/export')
  @RequirePermissions(['reports:export'])
  public async exportExpiryReport(
    @Query() request: ExpiryReportRequest,
    @Res() response: Response,
  ): Promise<void> {
    const report = await this.queryBus.execute<
      GetExpiryReportQuery,
      ExpiryReportReadModel
    >(new GetExpiryReportQuery(request.days, 1, 1, false));

    this.sendCsv(
      response,
      `expiry-report-${report.days}-days.csv`,
      expiryReportCsv(report),
    );
  }

  private sendCsv(response: Response, filename: string, content: string): void {
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    response.send(content);
  }
}
