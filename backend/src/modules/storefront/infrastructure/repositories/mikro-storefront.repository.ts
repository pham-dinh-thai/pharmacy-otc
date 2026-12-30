import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/postgresql';
import {
  type IStorefrontRepository,
  type ListStorefrontProducts,
} from '../../domain/storefront.repository';
import type {
  StorefrontCategory,
  StorefrontProduct,
  StorefrontProductCategory,
  StorefrontProductPage,
} from '../../application/storefront.read-model';
import { likePattern } from '../../../../shared/utils/list-filters';

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  product_count: number;
};

type ProductRow = {
  id: string;
  name: string;
  sku: string | null;
  unit: string | null;
  unit_price: string;
  image_url: string | null;
  description: string | null;
  warning: string | null;
  stock_quantity: number;
  categories: unknown;
};

const PRODUCT_SELECT = `
  select p.id,
         p.name,
         p.sku,
         p.unit,
         p.unit_price::text as unit_price,
         p.image_url,
         p.description,
         p.warning,
         coalesce(i.total_quantity, 0)::int as stock_quantity,
         coalesce(c.categories, '[]'::jsonb) as categories
  from products p
  left join inventories i on i.product_id = p.id
  left join lateral (
    select jsonb_agg(
             jsonb_build_object('id', cat.id, 'name', cat.name, 'slug', cat.slug)
             order by cat.created_at desc
           ) as categories
    from product_categories pc
    inner join categories cat on cat.id = pc.category_id and cat.deleted_at is null
    where pc.product_id = p.id
  ) c on true
`;

@Injectable()
export class MikroStorefrontRepository implements IStorefrontRepository {
  public constructor(private readonly entityManager: EntityManager) {}

  public async findCategories(): Promise<StorefrontCategory[]> {
    const rows = (await this.entityManager.getConnection().execute(
      `select c.id,
              c.name,
              c.slug,
              c.description,
              count(p.id)::int as product_count
       from categories c
       left join product_categories pc on pc.category_id = c.id
       left join products p on p.id = pc.product_id and p.deleted_at is null
       where c.deleted_at is null
       group by c.id
       order by c.created_at desc
       limit 100`,
    )) as CategoryRow[];

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      productCount: Number(row.product_count),
    }));
  }

  public async findProducts(
    filters: ListStorefrontProducts,
  ): Promise<StorefrontProductPage> {
    const { whereSql, params } = buildProductWhere(filters);
    const connection = this.entityManager.getConnection();

    const countRows = (await connection.execute(
      `select count(*)::int as total from products p where ${whereSql}`,
      params,
    )) as Array<{ total: number }>;
    const total = Number(countRows[0]?.total ?? 0);

    const offset = (filters.page - 1) * filters.limit;
    const rows = (await connection.execute(
      `${PRODUCT_SELECT} where ${whereSql} order by p.created_at desc limit ? offset ?`,
      [...params, filters.limit, offset],
    )) as ProductRow[];

    return {
      items: rows.map(toStorefrontProduct),
      total,
      page: filters.page,
      limit: filters.limit,
    };
  }

  public async findProductById(id: string): Promise<StorefrontProduct | null> {
    const rows = (await this.entityManager
      .getConnection()
      .execute(
        `${PRODUCT_SELECT} where p.id = ? and p.deleted_at is null limit 1`,
        [id],
      )) as ProductRow[];

    const row = rows[0];
    return row ? toStorefrontProduct(row) : null;
  }

  public async findProductsByIds(ids: string[]): Promise<StorefrontProduct[]> {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) return [];

    const placeholders = uniqueIds.map(() => '?').join(', ');
    const rows = (await this.entityManager
      .getConnection()
      .execute(
        `${PRODUCT_SELECT} where p.id in (${placeholders}) and p.deleted_at is null`,
        uniqueIds,
      )) as ProductRow[];

    return rows.map(toStorefrontProduct);
  }
}

function buildProductWhere(filters: ListStorefrontProducts): {
  whereSql: string;
  params: unknown[];
} {
  const conditions = ['p.deleted_at is null'];
  const params: unknown[] = [];

  const pattern = likePattern(filters.search);
  if (pattern) {
    conditions.push('p.name ilike ?');
    params.push(pattern);
  }

  if (filters.categoryId) {
    conditions.push(
      'exists (select 1 from product_categories fpc where fpc.product_id = p.id and fpc.category_id = ?)',
    );
    params.push(filters.categoryId);
  }

  return { whereSql: conditions.join(' and '), params };
}

function toStorefrontProduct(row: ProductRow): StorefrontProduct {
  const stockQuantity = Number(row.stock_quantity);

  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    unit: row.unit,
    unitPrice: String(row.unit_price),
    imageUrl: row.image_url,
    description: row.description,
    warning: row.warning,
    stockQuantity,
    inStock: stockQuantity > 0,
    categories: parseCategories(row.categories),
  };
}

function parseCategories(raw: unknown): StorefrontProductCategory[] {
  if (Array.isArray(raw)) return raw as StorefrontProductCategory[];
  if (typeof raw === 'string')
    return JSON.parse(raw) as StorefrontProductCategory[];

  return [];
}
