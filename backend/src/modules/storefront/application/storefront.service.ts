import { Inject, Injectable } from '@nestjs/common';
import {
  type IStorefrontRepository,
  type ListStorefrontProducts,
  STOREFRONT_REPOSITORY,
} from '../domain/storefront.repository';
import type {
  StorefrontCategory,
  StorefrontProduct,
  StorefrontProductPage,
} from './storefront.read-model';

export type { ListStorefrontProducts };

@Injectable()
export class StorefrontService {
  public constructor(
    @Inject(STOREFRONT_REPOSITORY)
    private readonly storefrontRepository: IStorefrontRepository,
  ) {}

  public async listCategories(): Promise<StorefrontCategory[]> {
    return this.storefrontRepository.findCategories();
  }

  public async listProducts(
    filters: ListStorefrontProducts,
  ): Promise<StorefrontProductPage> {
    return this.storefrontRepository.findProducts(filters);
  }

  public async getProduct(id: string): Promise<StorefrontProduct | null> {
    return this.storefrontRepository.findProductById(id);
  }

  public async getProductsByIds(ids: string[]): Promise<StorefrontProduct[]> {
    return this.storefrontRepository.findProductsByIds(ids);
  }
}
