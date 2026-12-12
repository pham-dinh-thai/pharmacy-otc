import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { OrderStatusBadge } from '@/app/(features)/(home)/orders/order-status-badge';
import { WorkspacePage } from '@/components/layout/WorkspaceShell';
import { FormMessage } from '@/components/roles/FormMessage';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import { authFetch } from '@/lib/auth';
import { first } from '@/lib/list-filters';
import {
  ORDER_FEED_LIMIT,
  ORDER_STATUS_FILTERS,
  formatOrderDate,
  type OrderPage,
  type OrderStatus,
} from '@/lib/orders';
import { formatVND } from '@/lib/utils';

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

type ListQuery = {
  error?: string | string[];
  updated?: string | string[];
  status?: string | string[];
  cursor?: string | string[];
};

function listHref(status: string, cursor?: string | null): string {
  const params = new URLSearchParams();

  if (status !== 'all') params.set('status', status);
  if (cursor) params.set('cursor', cursor);

  const query = params.toString();

  return query ? `${LIST_PATH}?${query}` : LIST_PATH;
}

function parseStatus(raw: string): OrderStatus | 'all' {
  return ORDER_STATUS_FILTERS.some((item) => item.value === raw)
    ? (raw as OrderStatus | 'all')
    : 'all';
}

async function OrderQueue({ searchParams }: { searchParams: Promise<ListQuery> }) {
  const user = await fetchCurrentUser();

  if (!user) redirect(`/login?next=${LIST_PATH}`);
  if (!user.isSuperAdmin && !hasPermission(user, 'orders:read')) {
    redirect('/dashboard');
  }

  const query = await searchParams;
  const status = parseStatus(first(query.status));
  const cursor = first(query.cursor).trim();
  const params = new URLSearchParams({ limit: String(ORDER_FEED_LIMIT) });

  if (status !== 'all') params.set('status', status);
  if (cursor) params.set('cursor', cursor);

  let res: Response;
  try {
    res = await authFetch(`/admin/orders?${params}`);
  } catch {
    throw new Error('Failed to fetch orders: network error');
  }

  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(listHref(status, cursor))}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch orders: ${res.status}`);

  const result = (await res.json()) as OrderPage;
  const canProcess =
    user.isSuperAdmin || hasPermission(user, 'orders:process');
  const currentHref = listHref(status, cursor);
  const detailHref = (id: string) =>
    `${LIST_PATH}/${id}?returnTo=${encodeURIComponent(currentHref)}`;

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
      title="Xử lý đơn hàng"
      intro="Theo dõi đơn mới, xác nhận, giao hàng và hoàn tất đơn của khách."
    >
      <FormMessage message={errorMessage} />
      <FormMessage message={updatedMessage} tone="success" />

      <div className="flex flex-wrap items-center gap-1 border-b border-rule">
        {ORDER_STATUS_FILTERS.map((option) => {
          const active = option.value === status;

          return (
            <Link
              key={option.value}
              href={listHref(option.value)}
              aria-current={active ? 'page' : undefined}
              className={`-mb-px border-b-2 px-3 py-2 text-[13px] transition-colors ${
                active
                  ? 'border-accent font-semibold text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      <p className="mt-4 text-[13px] text-muted">
        {result.items.length} đơn trên trang này
        {cursor ? ' · đang xem các đơn cũ hơn' : ''}
      </p>

      {result.items.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLASS}>Mã đơn</th>
                <th className={TH_CLASS}>Khách nhận</th>
                <th className={TH_CLASS}>Trạng thái</th>
                <th className={TH_CLASS}>Thanh toán</th>
                <th className={`${TH_CLASS} text-right`}>SL</th>
                <th className={`${TH_CLASS} text-right`}>Tổng tiền</th>
                <th className={TH_CLASS}>Tạo lúc</th>
                <th className={`${TH_CLASS} text-right`}>Hành động</th>
              </tr>
            </thead>

            <tbody>
              {result.items.map((order) => (
                <tr key={order.id}>
                  <td className={TD_CLASS}>
                    <Link
                      href={detailHref(order.id)}
                      className="font-semibold tabular-nums text-accent hover:underline"
                      title={order.id}
                    >
                      #{order.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className={TD_CLASS}>
                    <p className="font-medium">{order.shippingName || '—'}</p>
                    <p className="mt-1 text-[12px] text-muted">
                      {order.shippingPhone || '—'}
                    </p>
                  </td>
                  <td className={TD_CLASS}>
                    <OrderStatusBadge status={order.status} />
                  </td>
                  <td className={TD_CLASS}>
                    <span
                      className={
                        order.paymentStatus === 'paid'
                          ? 'text-emerald-800'
                          : 'text-muted'
                      }
                    >
                      {order.paymentStatus === 'paid'
                        ? 'Đã thanh toán'
                        : 'Chưa thanh toán'}
                    </span>
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {order.totalQuantity}
                  </td>
                  <td
                    className={`${TD_CLASS} whitespace-nowrap text-right tabular-nums`}
                  >
                    {formatVND(Number(order.totalAmount))}
                  </td>
                  <td className={`${TD_CLASS} whitespace-nowrap text-muted`}>
                    {formatOrderDate(order.createdAt)}
                  </td>
                  <td className={`${TD_CLASS} text-right`}>
                    <Link
                      href={detailHref(order.id)}
                      className="whitespace-nowrap text-[12px] font-medium text-accent hover:underline"
                    >
                      {canProcess ? 'Xử lý' : 'Xem'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 text-[13px] leading-6 text-muted">
          Không có đơn hàng nào phù hợp với bộ lọc.
        </p>
      )}

      <nav
        aria-label="Phân trang đơn hàng"
        className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[13px]"
      >
        {cursor ? (
          <Link
            href={listHref(status)}
            className="font-medium text-accent hover:underline"
          >
            ← Về các đơn mới nhất
          </Link>
        ) : (
          <span />
        )}

        {result.hasMore && result.nextCursor ? (
          <Link
            href={listHref(status, result.nextCursor)}
            className="border border-rule px-4 py-2 font-medium text-ink transition-colors hover:border-accent hover:text-accent"
          >
            Đơn cũ hơn →
          </Link>
        ) : (
          !cursor && <span className="text-muted">Đã hết đơn.</span>
        )}
      </nav>
    </WorkspacePage>
  );
}

export default function OrderQueuePage({
  searchParams,
}: {
  searchParams: Promise<ListQuery>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <OrderQueue searchParams={searchParams} />
    </Suspense>
  );
}
