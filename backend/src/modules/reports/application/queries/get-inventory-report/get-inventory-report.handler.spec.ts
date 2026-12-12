import { describe, expect, it, jest } from '@jest/globals';
import { GetInventoryReportHandler } from './get-inventory-report.handler';
import { GetInventoryReportQuery } from './get-inventory-report.query';
import type { InventoryReportData } from '../../../domain/reports.repository';

const PRODUCT_ID = 'b3d7f2a8-7a0e-4f1c-9c1a-4d3f5e6a7b8c';

describe('GetInventoryReportHandler', () => {
  it('maps the inventory page with totals', async () => {
    const data: InventoryReportData = {
      summary: {
        productCount: 1,
        batchCount: 2,
        totalQuantity: 12,
        stockValue: '30000',
      },
      items: [
        {
          productId: PRODUCT_ID,
          productName: 'Paracetamol 500mg',
          productSku: 'PARA-500',
          totalQuantity: 12,
          batchCount: 2,
          nearestExpiry: new Date('2027-01-01'),
          stockValue: '30000',
        },
      ],
      total: 1,
    };
    const getInventoryReport = jest
      .fn<(filters: unknown) => Promise<InventoryReportData>>()
      .mockResolvedValue(data);
    const handler = new GetInventoryReportHandler({
      getInventoryReport,
    } as never);

    const result = await handler.execute(new GetInventoryReportQuery(2, 10));

    expect(getInventoryReport).toHaveBeenCalledWith({
      limit: 10,
      offset: 10,
      paginate: true,
    });
    expect(result).toMatchObject({
      total: 1,
      page: 2,
      limit: 10,
      summary: { productCount: 1, stockValue: '30000' },
    });
    expect(result.items[0]).toMatchObject({
      productId: PRODUCT_ID,
      productName: 'Paracetamol 500mg',
      productSku: 'PARA-500',
      stockValue: '30000',
    });
  });

  it('requests every row when pagination is disabled for export', async () => {
    const getInventoryReport = jest
      .fn<(filters: unknown) => Promise<InventoryReportData>>()
      .mockResolvedValue({
        summary: {
          productCount: 0,
          batchCount: 0,
          totalQuantity: 0,
          stockValue: '0',
        },
        items: [],
        total: 0,
      });
    const handler = new GetInventoryReportHandler({
      getInventoryReport,
    } as never);

    await handler.execute(new GetInventoryReportQuery(1, 1, false));

    expect(getInventoryReport).toHaveBeenCalledWith({
      limit: 1,
      offset: 0,
      paginate: false,
    });
  });
});
