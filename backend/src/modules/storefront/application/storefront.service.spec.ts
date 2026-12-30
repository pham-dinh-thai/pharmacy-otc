import { describe, expect, it, jest } from '@jest/globals';
import type { IStorefrontRepository } from '../domain/storefront.repository';
import type {
  StorefrontCategory,
  StorefrontProduct,
} from './storefront.read-model';
import { StorefrontService } from './storefront.service';

const PRODUCT_ID = '642b3190-9e97-4ce3-8533-894bc879b4fc';

const category: StorefrontCategory = {
  id: '8b216824-b261-4481-bd4f-304def8b5b2d',
  name: 'Thuốc cảm cúm',
  slug: 'thuoc-cam-cum',
  description: null,
  productCount: 3,
};

const product: StorefrontProduct = {
  id: PRODUCT_ID,
  name: 'Sản phẩm A',
  sku: 'SP-A',
  unit: 'hộp',
  unitPrice: '25000',
  imageUrl: null,
  description: null,
  warning: null,
  stockQuantity: 12,
  inStock: true,
  categories: [{ id: category.id, name: category.name, slug: category.slug }],
};

const setup = () => {
  const repository: IStorefrontRepository = {
    findCategories: jest
      .fn<IStorefrontRepository['findCategories']>()
      .mockResolvedValue([category]),
    findProducts: jest
      .fn<IStorefrontRepository['findProducts']>()
      .mockResolvedValue({ items: [product], total: 1, page: 2, limit: 5 }),
    findProductById: jest
      .fn<IStorefrontRepository['findProductById']>()
      .mockResolvedValue(product),
    findProductsByIds: jest
      .fn<IStorefrontRepository['findProductsByIds']>()
      .mockResolvedValue([product]),
  };

  return { service: new StorefrontService(repository), repository };
};

describe('StorefrontService', () => {
  it('delegates category listing to the storefront repository', async () => {
    const { service, repository } = setup();

    await expect(service.listCategories()).resolves.toEqual([category]);
    expect(repository.findCategories).toHaveBeenCalledTimes(1);
  });

  it('delegates product filtering to the storefront repository', async () => {
    const { service, repository } = setup();
    const filters = {
      search: 'cảm',
      categoryId: category.id,
      page: 2,
      limit: 5,
    };

    await expect(service.listProducts(filters)).resolves.toEqual({
      items: [product],
      total: 1,
      page: 2,
      limit: 5,
    });
    expect(repository.findProducts).toHaveBeenCalledWith(filters);
  });

  it('delegates product detail lookup to the storefront repository', async () => {
    const { service, repository } = setup();

    await expect(service.getProduct(PRODUCT_ID)).resolves.toBe(product);
    expect(repository.findProductById).toHaveBeenCalledWith(PRODUCT_ID);
  });

  it('delegates batch product lookup to the storefront repository', async () => {
    const { service, repository } = setup();

    await expect(service.getProductsByIds([PRODUCT_ID])).resolves.toEqual([
      product,
    ]);
    expect(repository.findProductsByIds).toHaveBeenCalledTimes(1);
    expect(repository.findProductsByIds).toHaveBeenCalledWith([PRODUCT_ID]);
  });
});
