import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListInventoryAlertsRequest } from './list-inventory-alerts.request';

const validateRequest = async (payload: Record<string, unknown>) => {
  const instance = plainToInstance(ListInventoryAlertsRequest, payload);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  return { instance, errors };
};

describe('ListInventoryAlertsRequest', () => {
  it('accepts filters inside the allowed range', async () => {
    const { instance, errors } = await validateRequest({
      threshold: '20',
      days: '60',
      limit: '100',
    });

    expect(errors).toHaveLength(0);
    expect(instance).toMatchObject({ threshold: 20, days: 60, limit: 100 });
  });

  it('allows omitting every filter', async () => {
    const { errors } = await validateRequest({});

    expect(errors).toHaveLength(0);
  });

  it('rejects out-of-range values and unknown filters', async () => {
    const { errors } = await validateRequest({
      threshold: 0,
      days: 400,
      limit: 500,
      page: 2,
    });

    expect(errors.map((error) => error.property).sort()).toEqual([
      'days',
      'limit',
      'page',
      'threshold',
    ]);
  });
});
