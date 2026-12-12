import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReplaceMyContactsRequest } from './replace-my-contacts.request';

const validateRequest = async (payload: Record<string, unknown>) => {
  const instance = plainToInstance(ReplaceMyContactsRequest, payload);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  return { instance, errors };
};

describe('ReplaceMyContactsRequest', () => {
  it('accepts multiple phones and addresses', async () => {
    const { instance, errors } = await validateRequest({
      phones: [
        { phone: ' 0901234567 ', isPrimary: true },
        { phone: '0912345678', isPrimary: false },
      ],
      addresses: [
        { address: ' 12 Nguyễn Huệ ', isDefault: true },
        { address: '34 Lê Lợi', isDefault: false },
      ],
    });

    expect(errors).toHaveLength(0);
    expect(instance.phones[0].phone).toBe('0901234567');
    expect(instance.addresses[0].address).toBe('12 Nguyễn Huệ');
  });

  it('requires at least one phone and one address', async () => {
    const { errors } = await validateRequest({
      phones: [],
      addresses: [],
    });

    expect(errors.map((error) => error.property).sort()).toEqual([
      'addresses',
      'phones',
    ]);
  });

  it('rejects empty contact values and unknown fields', async () => {
    const { errors } = await validateRequest({
      phones: [{ phone: '   ' }],
      addresses: [{ address: '12 Nguyễn Huệ', note: 'nhà riêng' }],
    });

    expect(errors.map((error) => error.property).sort()).toEqual([
      'addresses',
      'phones',
    ]);
  });
});
