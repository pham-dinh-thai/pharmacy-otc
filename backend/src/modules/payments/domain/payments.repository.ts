import type { Payment } from './payment.aggregate';
import type { PaymentProvider } from './enums/payment-provider.enum';
import type { PaymentStatus } from './enums/payment-status.enum';

export type FindPaymentOptions = {
  forUpdate?: boolean;
};

export type FindPaymentsOptions = {
  search?: string;
  status?: PaymentStatus;
  provider?: PaymentProvider;
  from?: Date;
  until?: Date;
  limit: number;
  offset: number;
};

export type PaymentPage = {
  items: Payment[];
  total: number;
};

export interface IPaymentsRepository {
  findById(id: string, options?: FindPaymentOptions): Promise<Payment | null>;

  findByTransactionRef(
    transactionRef: string,
    options?: FindPaymentOptions,
  ): Promise<Payment | null>;

  findByOrderId(orderId: string): Promise<Payment | null>;

  findPage(options: FindPaymentsOptions): Promise<PaymentPage>;

  create(payment: Payment): Promise<Payment>;

  update(payment: Payment): Promise<Payment>;
}

export const PAYMENTS_REPOSITORY = 'IPaymentsRepository';
