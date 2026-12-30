import { describe, expect, it, jest } from '@jest/globals';
import { EntityManager } from '@mikro-orm/postgresql';
import { MikroProductsRepository } from './mikro-products.repository';
import { MikroProduct } from '../entities/mikro-product.entity';
import { MikroProductCategory } from '../../../categories/infrastructure/entities/mikro-product-category.entity';
import { MikroInventory } from '../../../inventories/infrastructure/entities/mikro-inventory.entity';
import { Product } from '../../domain/product.aggregate';

const PRODUCT_ID = '4e770b20-0ab6-494a-9bfd-e475e07c7a17';
const OTHER_PRODUCT_ID = '6f88c331-1bc7-4d5e-8e1f-a7c2d9e40b11';
const CATEGORY_ID_1 = '7d0d2c55-9a9d-4c7d-9f6a-3f7f5a1b2c3d';
const CATEGORY_ID_2 = '9b781a20-0ab6-494a-9bfd-e475e07c7a17';
const DELETED_AT = new Date('2026-02-01T00:00:00Z');

const persistentProduct = (
  deletedAt: Date | null = null,
  id = PRODUCT_ID,
): MikroProduct =>
  Object.assign(new MikroProduct(), {
    id,
    name: 'Thuốc OTC',
    unitPrice: 12500n,
    deletedAt,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

const product = (categoryIds: string[] = []): Product =>
  Product.fromPersistent({
    id: PRODUCT_ID,
    name: 'Thuốc OTC',
    unitPrice: '12500',
    categoryIds,
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });

const setup = () => {
  const findAndCount = jest.fn<
    (entity: unknown, where: unknown, options?: unknown) => Promise<any[]>
  >(() => Promise.resolve([[], 0]));
  const findOne = jest.fn<(entity: unknown, where: unknown) => Promise<any>>(
    () => Promise.resolve(null),
  );
  const find = jest.fn<
    (entity: unknown, where: unknown, options?: unknown) => Promise<any[]>
  >((entity) => {
    if (entity === MikroProductCategory) {
      return Promise.resolve([
        { productId: PRODUCT_ID, categoryId: CATEGORY_ID_1 },
      ]);
    }
    if (entity === MikroInventory) {
      return Promise.resolve([{ productId: PRODUCT_ID, totalQuantity: 10 }]);
    }

    return Promise.resolve([]);
  });

  const persist = jest.fn<(entity: unknown) => void>();
  const flush = jest.fn<() => Promise<void>>(() => Promise.resolve());
  const nativeDelete = jest.fn<
    (entity: unknown, where: unknown) => Promise<number>
  >(() => Promise.resolve(0));
  const insertMany = jest.fn<
    (entity: unknown, data: unknown) => Promise<unknown[]>
  >(() => Promise.resolve([]));
  const getReference = jest.fn<(entity: unknown, id: unknown) => MikroProduct>(
    () => persistentProduct(),
  );

  return {
    repository: new MikroProductsRepository({
      findAndCount,
      findOne,
      find,
      getReference,
      persist,
      flush,
      nativeDelete,
      insertMany,
    } as unknown as EntityManager),
    findAndCount,
    findOne,
    find,
    persist,
    flush,
    nativeDelete,
    insertMany,
    getReference,
  };
};

describe('MikroProductsRepository', () => {
  describe('findPage', () => {
    it('excludes deleted products by default and maps the categories of each item', async () => {
      const { repository, findAndCount } = setup();
      findAndCount.mockResolvedValue([[persistentProduct()], 1]);

      const result = await repository.findPage({ limit: 10, offset: 20 });

      expect(findAndCount).toHaveBeenCalledWith(
        MikroProduct,
        { deletedAt: null },
        { orderBy: { createdAt: 'desc' }, limit: 10, offset: 20 },
      );
      expect(result.total).toBe(1);
      expect(result.items[0].getCategoryIds()).toEqual([CATEGORY_ID_1]);
    });

    it('filters inStock from inventories instead of products.quantity', async () => {
      const { repository, findAndCount, find } = setup();

      await repository.findPage({ inStock: true });

      expect(find).toHaveBeenCalledWith(
        MikroInventory,
        { totalQuantity: { $gt: 0 } },
        { fields: ['productId'] },
      );
      expect(findAndCount.mock.calls[0][1]).toMatchObject({
        id: { $in: [PRODUCT_ID] },
      });
      expect(findAndCount.mock.calls[0][1]).not.toHaveProperty('quantity');

      findAndCount.mockClear();
      await repository.findPage({ deleted: true, inStock: false });

      expect(findAndCount.mock.calls[0][1]).toMatchObject({
        deletedAt: { $ne: null },
        id: { $nin: [PRODUCT_ID] },
      });
    });

    it('escapes LIKE wildcards and applies price bounds', async () => {
      const { repository, findAndCount } = setup();

      await repository.findPage({
        search: '  otc%_ ',
        minPrice: '10000',
        maxPrice: '20000',
      });

      expect(findAndCount.mock.calls[0][1]).toMatchObject({
        name: { $ilike: '%otc\\%\\_%' },
        unitPrice: { $gte: 10000n, $lte: 20000n },
      });
    });

    it('restricts results to products linked to a category', async () => {
      const { repository, findAndCount, find } = setup();
      find.mockResolvedValueOnce([{ productId: PRODUCT_ID }]);

      await repository.findPage({ categoryId: CATEGORY_ID_1 });

      expect(findAndCount.mock.calls[0][1]).toMatchObject({
        id: { $in: [PRODUCT_ID] },
      });
    });

    it('loads category links for the whole page in a single query', async () => {
      const { repository, findAndCount, find } = setup();
      findAndCount.mockResolvedValue([
        [
          persistentProduct(null, PRODUCT_ID),
          persistentProduct(null, OTHER_PRODUCT_ID),
        ],
        2,
      ]);
      find.mockImplementation((_entity, where) => {
        if (
          JSON.stringify(where) ===
          JSON.stringify({ productId: { $in: [PRODUCT_ID, OTHER_PRODUCT_ID] } })
        ) {
          return Promise.resolve([
            { productId: PRODUCT_ID, categoryId: CATEGORY_ID_1 },
            { productId: PRODUCT_ID, categoryId: CATEGORY_ID_2 },
          ]);
        }

        return Promise.resolve([]);
      });

      const result = await repository.findPage({ limit: 10 });

      expect(find).toHaveBeenCalledTimes(1);
      expect(find).toHaveBeenCalledWith(
        MikroProductCategory,
        { productId: { $in: [PRODUCT_ID, OTHER_PRODUCT_ID] } },
        { fields: ['productId', 'categoryId'] },
      );
      expect(result.items[0].getCategoryIds()).toEqual([
        CATEGORY_ID_1,
        CATEGORY_ID_2,
      ]);
      expect(result.items[1].getCategoryIds()).toEqual([]);
    });

    it('does not query category links when the page is empty', async () => {
      const { repository, findAndCount, find } = setup();
      findAndCount.mockResolvedValue([[], 0]);

      await repository.findPage({ limit: 10 });

      expect(find).not.toHaveBeenCalledWith(
        MikroProductCategory,
        expect.anything(),
        expect.anything(),
      );
    });
  });

  describe('findStockQuantities', () => {
    it('reads actual stock from the inventories view', async () => {
      const { repository, find } = setup();

      const result = await repository.findStockQuantities([PRODUCT_ID]);

      expect(find).toHaveBeenCalledWith(
        MikroInventory,
        { productId: { $in: [PRODUCT_ID] } },
        { fields: ['productId', 'totalQuantity'] },
      );
      expect(result.get(PRODUCT_ID)).toBe(10);
    });

    it('does not query inventories for an empty product list', async () => {
      const { repository, find } = setup();

      expect(await repository.findStockQuantities([])).toEqual(new Map());
      expect(find).not.toHaveBeenCalled();
    });
  });

  describe('detail lookups', () => {
    it('findById excludes deleted products while findByIdIncludingDeleted does not', async () => {
      const { repository, findOne } = setup();
      findOne.mockImplementation((_entity, where) =>
        Promise.resolve(
          (where as { deletedAt?: unknown }).deletedAt === null
            ? null
            : persistentProduct(DELETED_AT),
        ),
      );

      expect(await repository.findById(PRODUCT_ID)).toBeNull();
      expect(findOne).toHaveBeenCalledWith(MikroProduct, {
        id: PRODUCT_ID,
        deletedAt: null,
      });

      const result = await repository.findByIdIncludingDeleted(PRODUCT_ID);
      expect(findOne).toHaveBeenCalledWith(MikroProduct, { id: PRODUCT_ID });
      expect(result?.getDeletedAt()).toEqual(DELETED_AT);
    });

    it('findByIds loads products and category links in two queries and maps by id', async () => {
      const { repository, find } = setup();
      find.mockImplementation((entity) => {
        if (entity === MikroProduct) {
          return Promise.resolve([
            persistentProduct(null, PRODUCT_ID),
            persistentProduct(null, OTHER_PRODUCT_ID),
          ]);
        }
        if (entity === MikroProductCategory) {
          return Promise.resolve([
            { productId: OTHER_PRODUCT_ID, categoryId: CATEGORY_ID_2 },
            { productId: PRODUCT_ID, categoryId: CATEGORY_ID_1 },
          ]);
        }

        return Promise.resolve([]);
      });

      const result = await repository.findByIds([PRODUCT_ID, OTHER_PRODUCT_ID]);

      expect(find).toHaveBeenCalledTimes(2);
      expect(find).toHaveBeenCalledWith(MikroProduct, {
        id: { $in: [PRODUCT_ID, OTHER_PRODUCT_ID] },
        deletedAt: null,
      });
      expect(result.size).toBe(2);
      expect(result.get(PRODUCT_ID)?.getCategoryIds()).toEqual([CATEGORY_ID_1]);
      expect(result.get(OTHER_PRODUCT_ID)?.getCategoryIds()).toEqual([
        CATEGORY_ID_2,
      ]);
    });

    it('findByIds returns an empty map without querying when ids is empty', async () => {
      const { repository, find } = setup();

      await expect(repository.findByIds([])).resolves.toEqual(new Map());
      expect(find).not.toHaveBeenCalled();
    });
  });

  describe('writes', () => {
    it('replaces category links on create', async () => {
      const { repository, persist, flush, nativeDelete, insertMany } = setup();

      await repository.create(product([CATEGORY_ID_1, CATEGORY_ID_2]));

      expect(persist).toHaveBeenCalledTimes(1);
      expect(flush).toHaveBeenCalledTimes(1);
      expect(nativeDelete).toHaveBeenCalledWith(MikroProductCategory, {
        productId: PRODUCT_ID,
      });
      expect(insertMany).toHaveBeenCalledWith(MikroProductCategory, [
        Object.assign(new MikroProductCategory(), {
          productId: PRODUCT_ID,
          categoryId: CATEGORY_ID_1,
        }),
        Object.assign(new MikroProductCategory(), {
          productId: PRODUCT_ID,
          categoryId: CATEGORY_ID_2,
        }),
      ]);
    });

    it('uses a managed reference on update and skips inserts when no links remain', async () => {
      const { repository, persist, getReference, insertMany } = setup();

      await repository.update(product());

      expect(getReference).toHaveBeenCalledWith(MikroProduct, PRODUCT_ID);
      expect(persist).not.toHaveBeenCalled();
      expect(insertMany).not.toHaveBeenCalled();
    });
  });
});
