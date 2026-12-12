import type { OrderLineBatch } from '../../../domain/order-line.entity';

export class OrderLineReadModel {
  public constructor(
    public readonly productId: string,
    public readonly productName: string,
    public readonly productSku: string | null,
    public readonly unitPrice: string,
    public readonly quantity: number,
    public readonly lineTotal: string,
    public readonly batches: OrderLineBatch[],
  ) {}
}
