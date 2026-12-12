import { describe, expect, it, jest } from '@jest/globals';
import type { IInventoriesRepository } from '../../domain/inventories.repository';
import { BatchStatusSynchronizer } from './batch-status-synchronizer';

describe('BatchStatusSynchronizer', () => {
  it('syncs batch statuses when the application boots', async () => {
    const syncBatchStatuses = jest
      .fn<IInventoriesRepository['syncBatchStatuses']>()
      .mockResolvedValue(undefined);
    const synchronizer = new BatchStatusSynchronizer({
      syncBatchStatuses,
    } as unknown as IInventoriesRepository);

    await synchronizer.onApplicationBootstrap();

    expect(syncBatchStatuses).toHaveBeenCalledTimes(1);
  });

  it('does not fail startup when the sync query fails', async () => {
    const syncBatchStatuses = jest
      .fn<IInventoriesRepository['syncBatchStatuses']>()
      .mockRejectedValue(new Error('database offline'));
    const synchronizer = new BatchStatusSynchronizer({
      syncBatchStatuses,
    } as unknown as IInventoriesRepository);

    await expect(
      synchronizer.onApplicationBootstrap(),
    ).resolves.toBeUndefined();
  });
});
