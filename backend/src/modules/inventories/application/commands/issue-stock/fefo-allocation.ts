import { Batch } from '../../../domain/batch/batch.entity';
import { BatchStatus } from '../../../domain/batch/batch-status.enum';
import { InsufficientStockException } from '../../../domain/exceptions/inventory.exceptions';

export type FefoAllocation = {
  batch: Batch;
  quantity: number;
  beforeQuantity: number;
};

/** Chọn lô theo FEFO (hạn gần nhất trước) trên các lô đang khả dụng. */
export function selectFefoAllocations(
  batches: Batch[],
  quantity: number,
  now: Date = new Date(),
): FefoAllocation[] {
  const usableBatches = batches
    .filter(
      (batch) =>
        batch.getStatus() === BatchStatus.ACTIVE &&
        !batch.isExpired(now) &&
        batch.getQuantity() > 0,
    )
    .sort(
      (left, right) =>
        left.getExpiresAt().getTime() - right.getExpiresAt().getTime() ||
        left.getCreatedAt().getTime() - right.getCreatedAt().getTime() ||
        left.getId().localeCompare(right.getId()),
    );

  const available = usableBatches.reduce(
    (sum, batch) => sum + batch.getQuantity(),
    0,
  );

  if (available < quantity) {
    throw new InsufficientStockException(available, quantity);
  }

  const allocations: FefoAllocation[] = [];
  let remaining = quantity;

  for (const batch of usableBatches) {
    if (remaining === 0) break;

    const allocated = Math.min(batch.getQuantity(), remaining);
    allocations.push({
      batch,
      quantity: allocated,
      beforeQuantity: batch.getQuantity(),
    });
    remaining -= allocated;
  }

  return allocations;
}
