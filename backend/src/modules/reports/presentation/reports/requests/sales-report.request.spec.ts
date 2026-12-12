import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SalesReportRequest } from './sales-report.request';

const validateRequest = async (payload: Record<string, unknown>) => {
  const instance = plainToInstance(SalesReportRequest, payload);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  return { instance, errors };
};

describe('SalesReportRequest', () => {
  it('accepts date-only bounds and defaults to daily grouping', async () => {
    const { instance, errors } = await validateRequest({
      from: '2026-12-01',
      to: '2026-12-31',
    });

    expect(errors).toHaveLength(0);
    expect(instance.groupBy).toBe('day');
  });

  it('rejects an invalid calendar date and unknown grouping', async () => {
    const { errors } = await validateRequest({
      from: '2026-02-31',
      groupBy: 'week',
    });

    expect(errors.map((error) => error.property).sort()).toEqual([
      'from',
      'groupBy',
    ]);
  });
});
