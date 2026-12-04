import type { RestockStockItem } from '../../inventories/application/commands/restock-stock/restock-stock.command';
import type { Order } from '../domain/order.aggregate';

/**
 * Builds the restock payload from the batches recorded on each order line.
 * Lines created before batch tracking existed have an empty allocation and are
 * skipped, so cancelling them will not restore stock.
 */
export const restockItemsFromOrder = (order: Order): RestockStockItem[] =>
  order.getLines().flatMap((line): RestockStockItem[] => {
    const batches = line.getBatches();

    return batches.length > 0
      ? [{ productId: line.getProductId(), batches }]
      : [];
  });
