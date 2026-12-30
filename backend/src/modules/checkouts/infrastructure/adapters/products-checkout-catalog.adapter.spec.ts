import { describe, expect, it, jest } from '@jest/globals';
import { Product } from '../../../products/domain/product.aggregate';
import type { IProductsRepository } from '../../../products/domain/products.repository';
import { ProductsCheckoutCatalogAdapter } from './products-checkout-catalog.adapter';

const PRODUCT_ID = '642b3190-9e97-4ce3-8533-894bc879b4fc';
const OTHER_ID = '8b216824-b261-4481-bd4f-304def8b5b2d';

const product = (id: string, price: string): Product =>
  Product.fromPersistent({
    id,
    name: 'Thuốc A',
    sku: 'SKU-1',
    unitPrice: price,
    categoryIds: ['9b781a20-0ab6-494a-9bfd-e475e07c7a17'],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

describe('ProductsCheckoutCatalogAdapter', () => {
  it('loads products via findByIds in one repository call and maps snapshots without categories lookup per item', async () => {
    const findByIds = jest
      .fn<IProductsRepository['findByIds']>()
      .mockResolvedValue(
        new Map([
          [PRODUCT_ID, product(PRODUCT_ID, '15000')],
          [OTHER_ID, product(OTHER_ID, '25000')],
        ]),
      );
    const adapter = new ProductsCheckoutCatalogAdapter({
      findByIds,
    } as unknown as IProductsRepository);

    const result = await adapter.findByIds([OTHER_ID, PRODUCT_ID, OTHER_ID]);

    expect(findByIds).toHaveBeenCalledTimes(1);
    expect(findByIds).toHaveBeenCalledWith([OTHER_ID, PRODUCT_ID]);
    expect(result.get(PRODUCT_ID)).toEqual({
      productId: PRODUCT_ID,
      name: 'Thuốc A',
      sku: 'SKU-1',
      unitPrice: 15000n,
    });
    expect(result.get(OTHER_ID)?.unitPrice).toBe(25000n);
  });

  it('returns an empty map when repository finds nothing', async () => {
    const findByIds = jest
      .fn<IProductsRepository['findByIds']>()
      .mockResolvedValue(new Map());
    const adapter = new ProductsCheckoutCatalogAdapter({
      findByIds,
    } as unknown as IProductsRepository);

    await expect(adapter.findByIds([PRODUCT_ID])).resolves.toEqual(new Map());
  });
});
