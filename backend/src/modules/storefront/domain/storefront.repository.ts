import type {
  StorefrontCategory,
  StorefrontProduct,
  StorefrontProductPage,
} from '../application/storefront.read-model';

export type ListStorefrontProducts = {
  search?: string;
  categoryId?: string;
  page: number;
  limit: number;
};

/** Read repository riêng cho storefront public, không phụ thuộc repository ghi của products/categories. */
export interface IStorefrontRepository {
  /** Danh mục chưa xoá kèm số sản phẩm chưa xoá. */
  findCategories(): Promise<StorefrontCategory[]>;

  /** Trang sản phẩm chưa xoá, kèm tồn kho và danh mục còn hoạt động. */
  findProducts(filters: ListStorefrontProducts): Promise<StorefrontProductPage>;

  /** Chi tiết sản phẩm chưa xoá; trả về null nếu không tồn tại hoặc đã xoá mềm. */
  findProductById(id: string): Promise<StorefrontProduct | null>;

  /** Nhiều sản phẩm chưa xoá trong một truy vấn; bỏ qua id không tồn tại/đã xoá. */
  findProductsByIds(ids: string[]): Promise<StorefrontProduct[]>;
}

export const STOREFRONT_REPOSITORY = 'IStorefrontRepository';
