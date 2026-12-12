import { describe, expect, it } from '@jest/globals';
import {
  expiryReportCsv,
  inventoryReportCsv,
  salesReportCsv,
} from './report-csv';
import {
  ExpiryReportItemReadModel,
  ExpiryReportReadModel,
  ExpiryReportSummaryReadModel,
} from './queries/get-expiry-report/expiry-report.read-model';
import {
  InventoryReportItemReadModel,
  InventoryReportReadModel,
  InventoryReportSummaryReadModel,
} from './queries/get-inventory-report/inventory-report.read-model';
import {
  SalesReportBucketReadModel,
  SalesReportReadModel,
  SalesReportSummaryReadModel,
} from './queries/get-sales-report/sales-report.read-model';

describe('report CSV', () => {
  it('exports the sales summary with a total row and escaped values', () => {
    const report = new SalesReportReadModel(
      '2026-12-01',
      '2026-12-31',
      'day',
      new SalesReportSummaryReadModel(
        2,
        '1500000',
        '30000',
        '1000000',
        '500000',
        33.3,
      ),
      [
        new SalesReportBucketReadModel(
          '2026-12-01',
          2,
          '1500000',
          '30000',
          '1000000',
          '500000',
          33.3,
        ),
      ],
    );

    const csv = salesReportCsv(report);

    expect(csv.startsWith('\uFEFFKỳ,Số đơn')).toBe(true);
    expect(csv).toContain('2026-12-01,2,1500000,30000,1000000,500000,33.3');
    expect(csv).toContain('Tổng,2,1500000,30000,1000000,500000,33.3');
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('exports inventory rows with SKU and nearest expiry', () => {
    const report = new InventoryReportReadModel(
      new InventoryReportSummaryReadModel(1, 2, 12, '30000'),
      [
        new InventoryReportItemReadModel(
          'b3d7f2a8-7a0e-4f1c-9c1a-4d3f5e6a7b8c',
          'Paracetamol, "500mg"',
          'PARA-500',
          12,
          2,
          new Date('2027-01-01'),
          '30000',
        ),
      ],
      1,
      1,
      20,
    );

    const csv = inventoryReportCsv(report);

    expect(csv).toContain(
      '"Paracetamol, ""500mg""",PARA-500,12,2,2027-01-01,30000',
    );
  });

  it('exports expired and expiring batches with state labels', () => {
    const item = (daysRemaining: number) =>
      new ExpiryReportItemReadModel(
        'd440beec-63a5-47b5-bee0-9def3eb30f7c',
        'b3d7f2a8-7a0e-4f1c-9c1a-4d3f5e6a7b8c',
        'Paracetamol 500mg',
        null,
        'LOT-01',
        2,
        '10000',
        '20000',
        new Date('2026-12-01'),
        daysRemaining,
      );
    const report = new ExpiryReportReadModel(
      90,
      new ExpiryReportSummaryReadModel(1, 2, '20000', 1, 3, '45000'),
      [item(-1), item(10)],
      2,
      1,
      50,
    );

    const csv = expiryReportCsv(report);

    expect(csv).toContain('LOT-01,2,10000,20000,2026-12-01,-1,Hết hạn');
    expect(csv).toContain('LOT-01,2,10000,20000,2026-12-01,10,Cận hạn');
  });
});
