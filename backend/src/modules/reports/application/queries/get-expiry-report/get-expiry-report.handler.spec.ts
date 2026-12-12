import { describe, expect, it, jest } from '@jest/globals';
import { GetExpiryReportHandler } from './get-expiry-report.handler';
import { GetExpiryReportQuery } from './get-expiry-report.query';
import type { ExpiryReportData } from '../../../domain/reports.repository';

const BATCH_ID = 'd440beec-63a5-47b5-bee0-9def3eb30f7c';
const PRODUCT_ID = 'b3d7f2a8-7a0e-4f1c-9c1a-4d3f5e6a7b8c';

describe('GetExpiryReportHandler', () => {
  it('maps expiring batches and clamps the day window', async () => {
    const data: ExpiryReportData = {
      summary: {
        expiredBatches: 1,
        expiredQuantity: 2,
        expiredValue: '20000',
        expiringBatches: 1,
        expiringQuantity: 3,
        expiringValue: '45000',
      },
      items: [
        {
          batchId: BATCH_ID,
          productId: PRODUCT_ID,
          productName: 'Paracetamol 500mg',
          productSku: 'PARA-500',
          lotNumber: 'LOT-01',
          quantity: 2,
          unitCost: '10000',
          totalCost: '20000',
          expiresAt: new Date('2026-12-01'),
          daysRemaining: -11,
        },
      ],
      total: 2,
    };
    const getExpiryReport = jest
      .fn<(filters: unknown) => Promise<ExpiryReportData>>()
      .mockResolvedValue(data);
    const handler = new GetExpiryReportHandler({ getExpiryReport } as never);

    const result = await handler.execute(new GetExpiryReportQuery(500, 2, 10));

    expect(getExpiryReport).toHaveBeenCalledWith({
      days: 365,
      limit: 10,
      offset: 10,
      paginate: true,
    });
    expect(result).toMatchObject({ days: 365, total: 2, page: 2, limit: 10 });
    expect(result.summary).toMatchObject({
      expiredBatches: 1,
      expiringBatches: 1,
      expiredValue: '20000',
    });
    expect(result.items[0]).toMatchObject({
      batchId: BATCH_ID,
      daysRemaining: -11,
      totalCost: '20000',
    });
  });
});
