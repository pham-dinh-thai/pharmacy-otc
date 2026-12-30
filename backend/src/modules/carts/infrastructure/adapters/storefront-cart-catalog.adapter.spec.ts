import { describe, expect, it, jest } from '@jest/globals';
import type { StorefrontService } from '../../../storefront/application/storefront.service';
import type { StorefrontProduct } from '../../../storefront/application/storefront.read-model';
import { StorefrontCartCatalogAdapter } from './storefront-cart-catalog.adapter';

const PRODUCT_ID = '642b3190-9e97-4ce3-8533-894bc879b4fc';
const OTHER_ID = '8b216824-b261-4481-bd4f-304def8b5b2d';

const product = (id: string): StorefrontProduct => ({
  id,
  name: 'Thuốc A',
  sku: null,
  unit: 'hộp',
  unitPrice: '10000',
  imageUrl: null,
  description: null,
  warning: null,
  stockQuantity: 5,
  inStock: true,
  categories: [],
});

describe('StorefrontCartCatalogAdapter', () => {
  it('findProduct delegates to storefrontService.getProduct', async () => {
    const getProduct = jest
      .fn<StorefrontService['getProduct']>()
      .mockResolvedValue(product(PRODUCT_ID));
    const adapter = new StorefrontCartCatalogAdapter({
      getProduct,
    } as unknown as StorefrontService);

    await expect(adapter.findProduct(PRODUCT_ID)).resolves.toMatchObject({
      id: PRODUCT_ID,
    });
    expect(getProduct).toHaveBeenCalledWith(PRODUCT_ID);
  });

  it('findProducts calls getProductsByIds once with deduplicated ids and returns a map', async () => {
    const getProductsByIds = jest
      .fn<StorefrontService['getProductsByIds']>()
      .mockResolvedValue([product(PRODUCT_ID), product(OTHER_ID)]);
    const adapter = new StorefrontCartCatalogAdapter({
      getProductsByIds,
    } as unknown as StorefrontService);

    const result = await adapter.findProducts([OTHER_ID, PRODUCT_ID, OTHER_ID]);

    expect(getProductsByIds).toHaveBeenCalledTimes(1);
    expect(getProductsByIds).toHaveBeenCalledWith([OTHER_ID, PRODUCT_ID]);
    expect([...result.keys()].sort()).toEqual([PRODUCT_ID, OTHER_ID].sort());
  });

  it('findProducts returns an empty map without calling storefront when input is empty', async () => {
    const getProductsByIds = jest
      .fn<StorefrontService['getProductsByIds']>()
      .mockResolvedValue([]);
    const adapter = new StorefrontCartCatalogAdapter({
      getProductsByIds,
    } as unknown as StorefrontService);

    await expect(adapter.findProducts([])).resolves.toEqual(new Map());
    expect(getProductsByIds).toHaveBeenCalledTimes(1);
    expect(getProductsByIds).toHaveBeenCalledWith([]);
  });
});
