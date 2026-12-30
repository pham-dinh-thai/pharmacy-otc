import { describe, expect, it, jest } from '@jest/globals';
import type { EntityManager } from '@mikro-orm/postgresql';
import { MikroStorefrontRepository } from './mikro-storefront.repository';

const PRODUCT_ID = '642b3190-9e97-4ce3-8533-894bc879b4fc';
const CATEGORY_ID = '8b216824-b261-4481-bd4f-304def8b5b2d';

const productRow = (overrides: Record<string, unknown> = {}) => ({
  id: PRODUCT_ID,
  name: 'Sản phẩm A',
  sku: 'SP-A',
  unit: 'hộp',
  unit_price: '25000',
  image_url: '/api/uploads/a.png',
  description: 'Mô tả',
  warning: null,
  stock_quantity: 12,
  categories: [
    { id: CATEGORY_ID, name: 'Thuốc cảm cúm', slug: 'thuoc-cam-cum' },
  ],
  ...overrides,
});

const setup = () => {
  const execute = jest.fn<
    (sql: string, params?: unknown[]) => Promise<unknown>
  >(() => Promise.resolve([]));
  const entityManager = {
    getConnection: () => ({ execute }),
  } as unknown as EntityManager;

  return { repository: new MikroStorefrontRepository(entityManager), execute };
};

describe('MikroStorefrontRepository', () => {
  describe('findCategories', () => {
    it('returns categories with product counts from one query', async () => {
      const { repository, execute } = setup();
      execute.mockResolvedValueOnce([
        {
          id: CATEGORY_ID,
          name: 'Thuốc cảm cúm',
          slug: 'thuoc-cam-cum',
          description: null,
          product_count: 4,
        },
      ]);

      await expect(repository.findCategories()).resolves.toEqual([
        {
          id: CATEGORY_ID,
          name: 'Thuốc cảm cúm',
          slug: 'thuoc-cam-cum',
          description: null,
          productCount: 4,
        },
      ]);
      expect(execute).toHaveBeenCalledTimes(1);
      expect(execute.mock.calls[0][0]).toContain('where c.deleted_at is null');
      expect(execute.mock.calls[0][0]).toContain('p.deleted_at is null');
    });
  });

  describe('findProducts', () => {
    it('binds search and category filters as parameters and maps rows', async () => {
      const { repository, execute } = setup();
      execute
        .mockResolvedValueOnce([{ total: 15 }])
        .mockResolvedValueOnce([productRow()]);

      const result = await repository.findProducts({
        search: '  cảm % ',
        categoryId: CATEGORY_ID,
        page: 2,
        limit: 10,
      });

      expect(result).toEqual({
        total: 15,
        page: 2,
        limit: 10,
        items: [
          {
            id: PRODUCT_ID,
            name: 'Sản phẩm A',
            sku: 'SP-A',
            unit: 'hộp',
            unitPrice: '25000',
            imageUrl: '/api/uploads/a.png',
            description: 'Mô tả',
            warning: null,
            stockQuantity: 12,
            inStock: true,
            categories: [
              { id: CATEGORY_ID, name: 'Thuốc cảm cúm', slug: 'thuoc-cam-cum' },
            ],
          },
        ],
      });

      expect(execute).toHaveBeenCalledTimes(2);
      expect(execute.mock.calls[0][1]).toEqual(['%cảm \\%%', CATEGORY_ID]);
      expect(execute.mock.calls[1][1]).toEqual([
        '%cảm \\%%',
        CATEGORY_ID,
        10,
        10,
      ]);
    });

    it('marks out-of-stock products and accepts json string categories', async () => {
      const { repository, execute } = setup();
      execute.mockResolvedValueOnce([{ total: 1 }]).mockResolvedValueOnce([
        productRow({
          stock_quantity: 0,
          categories:
            '[{"id":"8b216824-b261-4481-bd4f-304def8b5b2d","name":"Thuốc cảm cúm","slug":"thuoc-cam-cum"}]',
        }),
      ]);

      const result = await repository.findProducts({ page: 1, limit: 20 });

      expect(result.items[0].inStock).toBe(false);
      expect(result.items[0].stockQuantity).toBe(0);
      expect(result.items[0].categories).toHaveLength(1);
    });

    it('keeps total count when requested page has no items', async () => {
      const { repository, execute } = setup();
      execute.mockResolvedValueOnce([{ total: 14 }]).mockResolvedValueOnce([]);

      await expect(
        repository.findProducts({ page: 99, limit: 20 }),
      ).resolves.toEqual({
        total: 14,
        page: 99,
        limit: 20,
        items: [],
      });
    });
  });

  describe('findProductById', () => {
    it('returns mapped product for an active product', async () => {
      const { repository, execute } = setup();
      execute.mockResolvedValueOnce([productRow()]);

      const result = await repository.findProductById(PRODUCT_ID);

      expect(result?.id).toBe(PRODUCT_ID);
      expect(execute.mock.calls[0][1]).toEqual([PRODUCT_ID]);
      expect(execute.mock.calls[0][0]).toContain('p.deleted_at is null');
    });

    it('returns null when product does not exist or is soft deleted', async () => {
      const { repository, execute } = setup();
      execute.mockResolvedValueOnce([]);

      await expect(repository.findProductById(PRODUCT_ID)).resolves.toBeNull();
    });
  });

  describe('findProductsByIds', () => {
    it('fetches all requested products in one parameterized query', async () => {
      const otherId = 'a26baada-37fd-48bf-a366-b465eb7ff608';
      const { repository, execute } = setup();
      execute.mockResolvedValueOnce([
        productRow(),
        productRow({ id: otherId, stock_quantity: 0 }),
      ]);

      const result = await repository.findProductsByIds([
        PRODUCT_ID,
        otherId,
        PRODUCT_ID,
      ]);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe(PRODUCT_ID);
      expect(result[1]).toMatchObject({ id: otherId, inStock: false });
      expect(execute).toHaveBeenCalledTimes(1);
      const [sql, params] = execute.mock.calls[0];
      expect(sql).toContain('where p.id in (?, ?) and p.deleted_at is null');
      expect(params).toEqual([PRODUCT_ID, otherId]);
    });

    it('does not query when ids is empty', async () => {
      const { repository, execute } = setup();

      await expect(repository.findProductsByIds([])).resolves.toEqual([]);
      expect(execute).not.toHaveBeenCalled();
    });
  });
});
