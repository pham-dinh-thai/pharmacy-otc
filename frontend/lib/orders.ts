export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'delivering'
  | 'completed'
  | 'cancelled'
  | 'failed';

export type OrderPaymentStatus = 'unpaid' | 'paid';

export type OrderLineBatch = {
  batchId: string;
  quantity: number;
};

export type OrderLine = {
  productId: string;
  productName: string;
  productSku: string | null;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  imageUrl?: string | null;
  batches?: OrderLineBatch[];
};

export type Order = {
  id: string;
  checkoutId: string;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  shippingName: string;
  shippingPhone: string;
  itemCount: number;
  totalQuantity: number;
  itemsAmount: string;
  shippingFee: string;
  totalAmount: string;
  createdAt: string;
  updatedAt: string;
  lines: OrderLine[];
};

export type OrderDetail = Order & {
  shippingName: string;
  shippingAddress: string;
  shippingPhone: string;
  note: string | null;
  confirmedAt: string | null;
  deliveringAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  failedAt: string | null;
  paidAt: string | null;
};

export type OrderPage = {
  items: Order[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
};

export const ORDER_FEED_LIMIT = 20;

export const ORDER_STATUS_FILTERS: readonly {
  value: OrderStatus | 'all';
  label: string;
}[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'delivering', label: 'Đang giao' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'cancelled', label: 'Đã huỷ' },
  { value: 'failed', label: 'Thất bại' },
];

export function orderStatusLabel(status: OrderStatus): string {
  return (
    ORDER_STATUS_FILTERS.find((item) => item.value === status)?.label ?? status
  );
}

export type OrderTransitionTone = 'primary' | 'danger';

export type OrderTransition = {
  status: OrderStatus;
  label: string;
  hint: string;
  tone: OrderTransitionTone;
};

/**
 * Các bước xử lý hợp lệ của đơn, khớp state machine ở domain backend:
 * pending → confirmed → delivering → completed, và pending/confirmed → cancelled.
 * `failed` chỉ do thanh toán đặt, không đổi tay được.
 */
const ORDER_TRANSITIONS: Partial<
  Record<OrderStatus, readonly OrderTransition[]>
> = {
  pending: [
    {
      status: 'confirmed',
      label: 'Xác nhận đơn',
      hint: 'Chấp nhận đơn và giữ tồn kho cho khách.',
      tone: 'primary',
    },
    {
      status: 'cancelled',
      label: 'Huỷ đơn',
      hint: 'Huỷ đơn và hoàn lại tồn kho theo đúng lô đã xuất.',
      tone: 'danger',
    },
  ],
  confirmed: [
    {
      status: 'delivering',
      label: 'Bắt đầu giao',
      hint: 'Chuyển đơn sang trạng thái đang giao.',
      tone: 'primary',
    },
    {
      status: 'cancelled',
      label: 'Huỷ đơn',
      hint: 'Huỷ đơn và hoàn lại tồn kho theo đúng lô đã xuất.',
      tone: 'danger',
    },
  ],
  delivering: [
    {
      status: 'completed',
      label: 'Hoàn tất đơn',
      hint: 'Xác nhận khách đã nhận hàng, đóng đơn.',
      tone: 'primary',
    },
  ],
};

export function orderTransitions(
  status: OrderStatus,
): readonly OrderTransition[] {
  return ORDER_TRANSITIONS[status] ?? [];
}

export function formatOrderDate(value: string): string {
  return new Date(value).toLocaleString('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}
