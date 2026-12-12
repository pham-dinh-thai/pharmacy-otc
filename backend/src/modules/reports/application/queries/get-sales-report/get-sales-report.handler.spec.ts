import { describe, expect, it, jest } from '@jest/globals';
import { GetSalesReportHandler } from './get-sales-report.handler';
import { GetSalesReportQuery } from './get-sales-report.query';
import type { SalesReportData } from '../../../domain/reports.repository';

describe('GetSalesReportHandler', () => {
  it('sums buckets and calculates gross profit and margin', async () => {
    const data: SalesReportData = {
      buckets: [
        {
          period: '2026-12-01',
          orderCount: 2,
          revenue: '1000000',
          shippingRevenue: '30000',
          cost: '700000',
        },
        {
          period: '2026-12-02',
          orderCount: 1,
          revenue: '500000',
          shippingRevenue: '15000',
          cost: '400000',
        },
      ],
    };
    const getSalesReport = jest
      .fn<(filters: unknown) => Promise<SalesReportData>>()
      .mockResolvedValue(data);
    const handler = new GetSalesReportHandler({ getSalesReport } as never);

    const result = await handler.execute(
      new GetSalesReportQuery('2026-12-01', '2026-12-31', 'day'),
    );

    expect(getSalesReport).toHaveBeenCalledWith({
      from: '2026-12-01',
      to: '2026-12-31',
      groupBy: 'day',
    });
    expect(result.summary).toMatchObject({
      orderCount: 3,
      revenue: '1500000',
      shippingRevenue: '45000',
      cost: '1100000',
      grossProfit: '400000',
      grossMarginPercent: 26.7,
    });
    expect(result.buckets[0]).toMatchObject({
      period: '2026-12-01',
      grossProfit: '300000',
      grossMarginPercent: 30,
    });
  });

  it('returns zero margin when there is no completed revenue', async () => {
    const getSalesReport = jest
      .fn<(filters: unknown) => Promise<SalesReportData>>()
      .mockResolvedValue({ buckets: [] });
    const handler = new GetSalesReportHandler({ getSalesReport } as never);

    const result = await handler.execute(
      new GetSalesReportQuery('2026-12-01', '2026-12-31', 'month'),
    );

    expect(result.summary).toMatchObject({
      orderCount: 0,
      revenue: '0',
      grossProfit: '0',
      grossMarginPercent: 0,
    });
    expect(result.buckets).toEqual([]);
  });

  it('rejects an inverted date range', () => {
    expect(() => new GetSalesReportQuery('2026-12-31', '2026-12-01')).toThrow(
      'Report start date must not be after end date',
    );
  });
});
