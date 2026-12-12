import { describe, expect, it, jest } from '@jest/globals';
import { GetInventoryAlertsHandler } from './get-inventory-alerts.handler';
import {
  DEFAULT_EXPIRY_WARNING_DAYS,
  DEFAULT_LOW_STOCK_THRESHOLD,
  GetInventoryAlertsQuery,
  MAX_ALERT_LIMIT,
} from './get-inventory-alerts.query';
import type { InventoryAlerts } from '../../../domain/inventories.repository';

const BATCH_ID = 'd440beec-63a5-47b5-bee0-9def3eb30f7c';
const PRODUCT_ID = 'b3d7f2a8-7a0e-4f1c-9c1a-4d3f5e6a7b8c';

describe('GetInventoryAlertsHandler', () => {
  it('maps low stock products and expiring batches', async () => {
    const alerts: InventoryAlerts = {
      lowStock: [
        {
          productId: PRODUCT_ID,
          productName: 'Paracetamol 500mg',
          productSku: 'PARA-500',
          totalQuantity: 4,
          batchCount: 1,
          nearestExpiry: new Date('2027-01-01'),
        },
      ],
      expiringBatches: [
        {
          batchId: BATCH_ID,
          productId: PRODUCT_ID,
          productName: 'Paracetamol 500mg',
          productSku: 'PARA-500',
          lotNumber: 'LOT-01',
          quantity: 2,
          expiresAt: new Date('2026-12-01'),
          daysRemaining: -11,
        },
      ],
    };
    const findAlerts = jest
      .fn<(filters: unknown) => Promise<InventoryAlerts>>()
      .mockResolvedValue(alerts);
    const handler = new GetInventoryAlertsHandler({ findAlerts } as never);

    const result = await handler.execute(
      new GetInventoryAlertsQuery(5, 30, 20),
    );

    expect(findAlerts).toHaveBeenCalledWith({
      threshold: 5,
      days: 30,
      limit: 20,
    });
    expect(result).toMatchObject({ threshold: 5, days: 30 });
    expect(result.lowStock[0]).toMatchObject({
      productId: PRODUCT_ID,
      totalQuantity: 4,
      nearestExpiry: new Date('2027-01-01'),
    });
    expect(result.expiringBatches[0]).toMatchObject({
      batchId: BATCH_ID,
      daysRemaining: -11,
    });
  });

  it('clamps filter values to safe bounds', async () => {
    const findAlerts = jest
      .fn<(filters: unknown) => Promise<InventoryAlerts>>()
      .mockResolvedValue({ lowStock: [], expiringBatches: [] });
    const handler = new GetInventoryAlertsHandler({ findAlerts } as never);

    const result = await handler.execute(
      new GetInventoryAlertsQuery(5000, 0, 999),
    );

    expect(findAlerts).toHaveBeenCalledWith({
      threshold: 1000,
      days: 1,
      limit: MAX_ALERT_LIMIT,
    });
    expect(result.threshold).toBe(1000);
    expect(result.days).toBe(1);
  });

  it('uses the default thresholds when no filters are supplied', async () => {
    const findAlerts = jest
      .fn<(filters: unknown) => Promise<InventoryAlerts>>()
      .mockResolvedValue({ lowStock: [], expiringBatches: [] });
    const handler = new GetInventoryAlertsHandler({ findAlerts } as never);

    const result = await handler.execute(new GetInventoryAlertsQuery());

    expect(findAlerts).toHaveBeenCalledWith({
      threshold: DEFAULT_LOW_STOCK_THRESHOLD,
      days: DEFAULT_EXPIRY_WARNING_DAYS,
      limit: 50,
    });
    expect(result.lowStock).toEqual([]);
    expect(result.expiringBatches).toEqual([]);
  });
});
