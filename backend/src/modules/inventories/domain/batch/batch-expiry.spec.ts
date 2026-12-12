import { describe, expect, it } from '@jest/globals';
import { BatchStatus } from './batch-status.enum';
import {
  isExpiredDate,
  resolveBatchStatus,
  toDateKey,
  todayInInventoryZone,
} from './batch-expiry';

describe('batch expiry', () => {
  it('formats date-only values in UTC', () => {
    expect(toDateKey(new Date('2026-12-31T00:00:00.000Z'))).toBe('2026-12-31');
  });

  it('moves to the next day at Vietnam midnight', () => {
    expect(todayInInventoryZone(new Date('2026-12-12T16:59:59.000Z'))).toBe(
      '2026-12-12',
    );
    expect(todayInInventoryZone(new Date('2026-12-12T17:00:00.000Z'))).toBe(
      '2026-12-13',
    );
  });

  it('keeps a batch usable through its expiry date', () => {
    const expiresAt = new Date('2026-12-12T00:00:00.000Z');
    const now = new Date('2026-12-12T10:00:00.000Z');

    expect(isExpiredDate(expiresAt, now)).toBe(false);
    expect(isExpiredDate(expiresAt, new Date('2026-12-13T04:00:00.000Z'))).toBe(
      true,
    );
  });

  it('derives status from quantity first, then expiry', () => {
    const expired = new Date('2026-12-01T00:00:00.000Z');
    const today = new Date('2026-12-12T00:00:00.000Z');
    const future = new Date('2027-01-01T00:00:00.000Z');
    const now = new Date('2026-12-12T05:00:00.000Z');

    expect(resolveBatchStatus(0, future, now)).toBe(BatchStatus.OUT);
    expect(resolveBatchStatus(5, expired, now)).toBe(BatchStatus.EXPIRED);
    expect(resolveBatchStatus(5, today, now)).toBe(BatchStatus.ACTIVE);
    expect(resolveBatchStatus(5, future, now)).toBe(BatchStatus.ACTIVE);
  });
});
