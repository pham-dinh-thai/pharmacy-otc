import { PaymentGatewayField } from '../../../../../../payments/domain/payment-gateway';

export type CreateSepayPaymentFormInput = {
  orderId: string;
  amount: number;
};

export type CreateSepayPaymentFormResult = {
  gateway: {
    url: string;
    fields: PaymentGatewayField[];
  };
  transactionRef: string;
};

export interface ICreateSepayPaymentFormPort {
  getGateway(input: CreateSepayPaymentFormInput): CreateSepayPaymentFormResult;
}

export const CREATE_SEPAY_PAYMENT_FORM_PORT = 'ICreateSepayPaymentFormPort';
