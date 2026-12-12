import { Suspense } from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { OrderStatusBadge } from '@/app/(features)/(home)/orders/order-status-badge';
import { WorkspacePage } from '@/components/layout/WorkspaceShell';
import { FormMessage } from '@/components/roles/FormMessage';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import { authFetch } from '@/lib/auth';
import { first } from '@/lib/list-filters';
import {
  formatOrderDate,
  orderStatusLabel,
  orderTransitions,
  type OrderDetail,
} from '@/lib/orders';
import { formatVND } from '@/lib/utils';
import { OrderStatusActions } from '../order-status-actions';

const LIST_PATH = '/order-processing';
const TH_CLASS =
  'border-b border-rule py-2 pr-4 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted';
const TD_CLASS = 'border-b border-rule py-4 pr-4 align-top';

const ERROR_MESSAGES: Record<string, string> = {
  forbidden: 'Bạn không có quyền xử lý đơn hàng.',
  missing: 'Thiếu mã đơn hàng.',
  invalid: 'Yêu cầu không hợp lệ. Kiểm tra lại trạng thái đơn.',
  conflict: 'Đơn không còn ở trạng thái cho phép thao tác này.',
  notfound: 'Không tìm thấy đơn hàng.',
  server: 'Không lưu được thay đổi. Kiểm tra kết nối rồi thử lại.',
};

const UPDATED_MESSAGES: Record<string, string> = {
  confirmed: 'Đã xác nhận đơn hàng.',
  delivering: 'Đã chuyển đơn sang trạng thái đang giao.',
  completed: 'Đã hoàn tất đơn hàng.',
  cancelled: 'Đã huỷ đơn hàng và hoàn lại tồn kho theo lô.',
};

type DetailQuery = {
  error?: string | string[];
  updated?: string | string[];
  returnTo?: string | string[];
};

function returnPath(value: string): string {
  try {
    const url = new URL(value, 'http://localhost');

    if (url.pathname === LIST_PATH || url.pathname.startsWith(`${LIST_PATH}/`)) {
      return `${url.pathname}${url.search}`;
    }
  } catch {
    // Rơi xuống danh sách mặc định.
  }

  return LIST_PATH;
}

async function OrderDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<DetailQuery>;
}) {
  const user = await fetchCurrentUser();

  if (!user) redirect(`/login?next=${LIST_PATH}`);
  if (!user.isSuperAdmin && !hasPermission(user, 'orders:read')) {
    redirect('/dashboard');
  }

  const [{ id }, query] = await Promise.all([params, searchParams]);
  const back = returnPath(first(query.returnTo));
  const detailHref = `${LIST_PATH}/${id}`;
  // Giữ bộ lọc/danh sách đang xem để nút "← Danh sách" quay lại đúng chỗ.
  const selfHref =
    back === LIST_PATH
      ? detailHref
      : `${detailHref}?returnTo=${encodeURIComponent(back)}`;

  let res: Response;
  try {
    res = await authFetch(`/admin/orders/${encodeURIComponent(id)}`);
  } catch {
    throw new Error('Failed to fetch order: network error');
  }

  if (res.status === 404) notFound();
  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(detailHref)}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch order: ${res.status}`);

  const order = (await res.json()) as OrderDetail;
  const canProcess =
    user.isSuperAdmin || hasPermission(user, 'orders:process');
  const transitions = canProcess ? orderTransitions(order.status) : [];

  const timeline = [
    { label: 'Đặt hàng', at: order.createdAt },
    { label: 'Xác nhận', at: order.confirmedAt },
    { label: 'Bắt đầu giao', at: order.deliveringAt },
    { label: 'Hoàn tất', at: order.completedAt },
    { label: 'Đã thanh toán', at: order.paidAt },
    { label: 'Thất bại', at: order.failedAt },
    { label: 'Đã huỷ', at: order.cancelledAt },
  ].filter(
    (entry): entry is { label: string; at: string } => entry.at !== null,
  );

  const errorMessage = query.error
    ? (ERROR_MESSAGES[first(query.error)] ?? ERROR_MESSAGES.server)
    : undefined;
  const updatedMessage =
    !query.error && query.updated
      ? UPDATED_MESSAGES[first(query.updated)]
      : undefined;

  return (
    <WorkspacePage
      eyebrow="Không gian làm việc"
      title={`Đơn #${order.id.slice(0, 8)}`}
      intro={`${order.shippingName} · ${formatOrderDate(order.createdAt)}.`}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href={back}
          className="text-[13px] font-medium text-accent hover:underline"
        >
          ← Danh sách đơn hàng
        </Link>

        <OrderStatusActions
          orderId={order.id}
          returnTo={selfHref}
          transitions={transitions}
        />
      </div>

      <FormMessage message={errorMessage} />
      <FormMessage message={updatedMessage} tone="success" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="border border-rule bg-paper">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold">Sản phẩm</h2>
              <p className="mt-1 text-[13px] text-muted">
                {order.itemCount} mặt hàng · {order.totalQuantity} sản phẩm
              </p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>

          <div className="overflow-x-auto px-6 py-4">
            <table className="w-full min-w-[640px] border-collapse text-[13px]">
              <thead>
                <tr>
                  <th className={TH_CLASS}>Sản phẩm</th>
                  <th className={`${TH_CLASS} text-right`}>SL</th>
                  <th className={`${TH_CLASS} text-right`}>Đơn giá</th>
                  <th className={`${TH_CLASS} text-right`}>Thành tiền</th>
                  <th className={TH_CLASS}>Lô xuất</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((line) => (
                  <tr key={line.productId}>
                    <td className={TD_CLASS}>
                      <Link
                        href={`/product/${line.productId}`}
                        className="font-medium hover:text-accent"
                      >
                        {line.productName}
                      </Link>
                      {line.productSku && (
                        <p className="mt-1 text-[12px] text-muted">
                          Mã: {line.productSku}
                        </p>
                      )}
                    </td>
                    <td className={`${TD_CLASS} text-right tabular-nums`}>
                      {line.quantity}
                    </td>
                    <td
                      className={`${TD_CLASS} whitespace-nowrap text-right tabular-nums`}
                    >
                      {formatVND(Number(line.unitPrice))}
                    </td>
                    <td
                      className={`${TD_CLASS} whitespace-nowrap text-right font-semibold tabular-nums`}
                    >
                      {formatVND(Number(line.lineTotal))}
                    </td>
                    <td className={TD_CLASS}>
                      {line.batches && line.batches.length > 0 ? (
                        <ul className="space-y-1 text-[12px] text-muted">
                          {line.batches.map((batch) => (
                            <li key={batch.batchId} className="tabular-nums">
                              Lô {batch.batchId.slice(0, 8)} × {batch.quantity}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-[12px] text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="grid gap-3 border-t border-rule px-6 py-5 text-[13px]">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Tiền hàng</dt>
              <dd className="tabular-nums">
                {formatVND(Number(order.itemsAmount))}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Phí giao hàng</dt>
              <dd className="tabular-nums">
                {formatVND(Number(order.shippingFee))}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-rule pt-3">
              <dt className="font-medium">Tổng cộng</dt>
              <dd className="text-[16px] font-semibold tabular-nums text-accent">
                {formatVND(Number(order.totalAmount))}
              </dd>
            </div>
          </dl>
        </section>

        <aside className="space-y-6">
          <section className="border border-rule bg-paper px-6 py-5">
            <h2 className="text-[15px] font-semibold">Giao hàng</h2>
            <dl className="mt-4 space-y-3 text-[13px]">
              <div>
                <dt className="text-muted">Người nhận</dt>
                <dd className="mt-1 font-medium">{order.shippingName}</dd>
              </div>
              <div>
                <dt className="text-muted">Điện thoại</dt>
                <dd className="mt-1 font-medium">{order.shippingPhone}</dd>
              </div>
              <div>
                <dt className="text-muted">Địa chỉ</dt>
                <dd className="mt-1 leading-6">{order.shippingAddress}</dd>
              </div>
              {order.note && (
                <div>
                  <dt className="text-muted">Ghi chú</dt>
                  <dd className="mt-1 leading-6">{order.note}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="border border-rule bg-paper px-6 py-5">
            <h2 className="text-[15px] font-semibold">Thanh toán</h2>
            <p className="mt-3 text-[13px]">
              <span
                className={
                  order.paymentStatus === 'paid'
                    ? 'font-medium text-emerald-800'
                    : 'text-muted'
                }
              >
                {order.paymentStatus === 'paid'
                  ? 'Đã thanh toán'
                  : 'Chưa thanh toán'}
              </span>
            </p>
            {order.paidAt && (
              <p className="mt-1 text-[12px] text-muted">
                Lúc {formatOrderDate(order.paidAt)}
              </p>
            )}
          </section>

          <section className="border border-rule bg-paper px-6 py-5">
            <h2 className="text-[15px] font-semibold">Lịch sử trạng thái</h2>
            <ol className="mt-4 space-y-3 text-[13px]">
              {timeline.map((entry) => (
                <li key={entry.label} className="flex justify-between gap-3">
                  <span>{entry.label}</span>
                  <span className="whitespace-nowrap text-[12px] text-muted">
                    {formatOrderDate(entry.at)}
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-4 border-t border-rule pt-3 text-[12px] text-muted">
              Trạng thái hiện tại: {orderStatusLabel(order.status)}
            </p>
          </section>
        </aside>
      </div>
    </WorkspacePage>
  );
}

export default function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<DetailQuery>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <OrderDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
