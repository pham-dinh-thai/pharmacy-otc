import { ProductIdRequiredException } from '../../../shared/domain/exceptions/value-object.exceptions';
import { Id } from '../../../shared/domain/value-objects/id.value-object';
import { Money } from '../../../shared/domain/value-objects/money.value-object';
import { Quantity } from '../../../shared/domain/value-objects/quantity.value-object';
import {
  InvalidOrderLineBatchException,
  InvalidOrderLineQuantityException,
  InvalidOrderProductNameException,
} from './exceptions/order.exception';

const MAX_PRODUCT_NAME_LENGTH = 255;
const MAX_PRODUCT_SKU_LENGTH = 100;

export type OrderLineBatch = {
  batchId: string;
  quantity: number;
};

export type CreateOrderLineProps = {
  productId: string;
  productName: string;
  productSku: string | null;
  unitPrice: bigint;
  quantity: number;
};

export type FromPersistentOrderLineProps = CreateOrderLineProps & {
  id: string;
  batches?: OrderLineBatch[];
};

export class OrderLine {
  private batches: OrderLineBatch[];

  private constructor(
    private readonly id: Id,
    private readonly productId: string,
    private readonly productName: string,
    private readonly productSku: string | null,
    private readonly unitPrice: Money,
    private readonly quantity: Quantity,
    batches: OrderLineBatch[],
  ) {
    this.batches = batches;
  }

  public static create(props: CreateOrderLineProps): OrderLine {
    return new OrderLine(
      Id.generateV7(),
      OrderLine.normalizeProductId(props.productId),
      OrderLine.normalizeProductName(props.productName),
      OrderLine.normalizeProductSku(props.productSku),
      Money.create(props.unitPrice),
      OrderLine.normalizeQuantity(props.quantity),
      [],
    );
  }

  public static fromPersistent(props: FromPersistentOrderLineProps): OrderLine {
    const quantity = OrderLine.normalizeQuantity(props.quantity);

    return new OrderLine(
      Id.create(props.id),
      OrderLine.normalizeProductId(props.productId),
      OrderLine.normalizeProductName(props.productName),
      OrderLine.normalizeProductSku(props.productSku),
      Money.create(props.unitPrice),
      quantity,
      OrderLine.normalizeBatches(props.batches ?? [], quantity.getValue()),
    );
  }

  /**
   * Records which inventory batches were issued for this line. Called once,
   * right after stock is reserved, so the order can restore the exact batches
   * on cancellation without relying on audit logs.
   */
  public assignBatches(batches: OrderLineBatch[]): void {
    if (this.batches.length > 0) {
      throw new InvalidOrderLineBatchException(
        'Batches have already been assigned to this order line',
      );
    }

    const quantity = this.quantity.getValue();
    const normalized = OrderLine.normalizeBatches(batches, quantity);

    if (normalized.length === 0) {
      throw new InvalidOrderLineBatchException(
        'At least one batch is required to assign stock to an order line',
      );
    }

    this.batches = normalized;
  }

  public getTotal(): Money {
    return this.unitPrice.multiply(this.quantity.getValue());
  }

  public getId(): string {
    return this.id.toString();
  }

  public getProductId(): string {
    return this.productId;
  }

  public getProductName(): string {
    return this.productName;
  }

  public getProductSku(): string | null {
    return this.productSku;
  }

  public getUnitPrice(): bigint {
    return this.unitPrice.toBigInt();
  }

  public getQuantity(): number {
    return this.quantity.getValue();
  }

  public getBatches(): OrderLineBatch[] {
    return this.batches.map((batch) => ({ ...batch }));
  }

  private static normalizeBatches(
    raw: OrderLineBatch[],
    expectedQuantity: number,
  ): OrderLineBatch[] {
    if (!Array.isArray(raw)) {
      throw new InvalidOrderLineBatchException('Batches must be an array');
    }

    const seen = new Set<string>();

    const batches = raw.map((batch) => {
      const batchId = batch?.batchId?.trim();

      if (!batchId) {
        throw new InvalidOrderLineBatchException('Batch id is required');
      }

      if (seen.has(batchId)) {
        throw new InvalidOrderLineBatchException(
          `Batch "${batchId}" appears more than once in the order line`,
        );
      }

      seen.add(batchId);

      if (!Number.isInteger(batch.quantity) || batch.quantity <= 0) {
        throw new InvalidOrderLineBatchException(
          'Batch quantity must be a positive integer',
        );
      }

      return { batchId, quantity: batch.quantity };
    });

    if (batches.length === 0) return [];

    const total = batches.reduce((sum, batch) => sum + batch.quantity, 0);

    if (total !== expectedQuantity) {
      throw new InvalidOrderLineBatchException(
        `Batch quantities (${total}) must add up to the line quantity (${expectedQuantity})`,
      );
    }

    return batches;
  }

  private static normalizeProductId(raw: string): string {
    const productId = raw?.trim();

    if (!productId) {
      throw new ProductIdRequiredException();
    }

    return productId;
  }

  private static normalizeProductName(raw: string): string {
    const productName = raw?.trim();

    if (!productName) {
      throw new InvalidOrderProductNameException('Product name is required');
    }

    if (productName.length > MAX_PRODUCT_NAME_LENGTH) {
      throw new InvalidOrderProductNameException(
        `Product name must have at most ${MAX_PRODUCT_NAME_LENGTH} characters`,
      );
    }

    return productName;
  }

  private static normalizeProductSku(raw: string | null): string | null {
    const productSku = raw?.trim().toUpperCase();

    return productSku ? productSku.slice(0, MAX_PRODUCT_SKU_LENGTH) : null;
  }

  private static normalizeQuantity(value: number): Quantity {
    const quantity = Quantity.create(value);

    if (quantity.isZero()) {
      throw new InvalidOrderLineQuantityException();
    }

    return quantity;
  }
}
