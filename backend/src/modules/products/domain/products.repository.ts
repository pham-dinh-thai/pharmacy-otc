import type { TriStateFilter } from '../../../shared/utils/list-filters';
import { Product } from './product.aggregate';

export type FindProductsFilters = {
  search?: string;
  deleted?: TriStateFilter;
  categoryId?: string;
  inStock?: TriStateFilter;
  minPrice?: string;
  maxPrice?: string;
  limit?: number;
  offset?: number;
};

export type ProductPage = {
  items: Product[];
  total: number;
};

export interface IProductsRepository {
  findPage(filters?: FindProductsFilters): Promise<ProductPage>;

  findByIdIncludingDeleted(id: string): Promise<Product | null>;

  findById(id: string): Promise<Product | null>;

  /** Chỉ sản phẩm chưa xoá, map theo id. */
  findByIds(ids: string[]): Promise<Map<string, Product>>;

  /** Tồn thực tế theo productId, lấy từ view `inventories`. */
  findStockQuantities(productIds: string[]): Promise<Map<string, number>>;

  existsBySku(sku: string, excludeId?: string): Promise<boolean>;

  create(product: Product): Promise<void>;

  update(product: Product): Promise<void>;
}

export const PRODUCTS_REPOSITORY = 'IProductsRepository';
