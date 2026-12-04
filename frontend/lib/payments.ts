export type PaymentProvider = 'sepay' | 'zalopay';
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'expired';

export type Payment = {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  amount: number;
  transactionRef: string;
  providerTransactionNo: string | null;
  bankCode: string | null;
  responseCode: string | null;
  paidAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PaymentPage = {
  items: Payment[];
  total: number;
  page: number;
  limit: number;
};

export const PAYMENT_PROVIDER_OPTIONS: readonly {
  value: '' | PaymentProvider;
  label: string;
}[] = [
  { value: '', label: 'Tất cả' },
  { value: 'sepay', label: 'SePay' },
  { value: 'zalopay', label: 'ZaloPay' },
];

export const PAYMENT_STATUS_OPTIONS: readonly {
  value: '' | PaymentStatus;
  label: string;
}[] = [
  { value: '', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ thanh toán' },
  { value: 'success', label: 'Thành công' },
  { value: 'failed', label: 'Thất bại' },
  { value: 'expired', label: 'Hết hạn' },
];

export function paymentProviderLabel(value: PaymentProvider): string {
  return (
    PAYMENT_PROVIDER_OPTIONS.find((item) => item.value === value)?.label ?? value
  );
}

export function paymentStatusLabel(value: PaymentStatus): string {
  return (
    PAYMENT_STATUS_OPTIONS.find((item) => item.value === value)?.label ?? value
  );
}

export function formatPaymentTimestamp(
  value: string | null | undefined,
): string {
  if (!value) return '—';

  return new Date(value).toLocaleString('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}
