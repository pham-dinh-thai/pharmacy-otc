import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { WorkspacePage } from '@/components/layout/WorkspaceShell';
import {
  FilterForm,
  type FilterField,
} from '@/components/pagination/FilterForm';
import { PageSizeForm } from '@/components/pagination/PageSizeForm';
import { PaginationNav } from '@/components/pagination/PaginationNav';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import { authFetch } from '@/lib/auth';
import { dateBoundary, first, listApiQuery } from '@/lib/list-filters';
import { listPageHref, parseLimit, parsePage } from '@/lib/pagination';
import {
  PAYMENT_PROVIDER_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  formatPaymentTimestamp,
  paymentProviderLabel,
  paymentStatusLabel,
  type PaymentPage,
  type PaymentProvider,
  type PaymentStatus,
} from '@/lib/payments';
import { formatVND } from '@/lib/utils';

const TH_CLASS =
  'border-b border-rule py-2 pr-4 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted';
const TD_CLASS = 'border-b border-rule py-4 pr-4 align-top';

type ListQuery = {
  search?: string | string[];
  status?: string | string[];
  provider?: string | string[];
  from?: string | string[];
  to?: string | string[];
  page?: string | string[];
  limit?: string | string[];
};

function isPaymentStatus(value: string): value is PaymentStatus {
  return ['pending', 'success', 'failed', 'expired'].includes(value);
}

function isPaymentProvider(value: string): value is PaymentProvider {
  return value === 'sepay' || value === 'zalopay';
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  const tone =
    status === 'success'
      ? 'border-emerald-700 text-emerald-800'
      : status === 'failed'
        ? 'border-red-600 text-red-700'
        : status === 'expired'
          ? 'border-rule text-muted'
          : 'border-amber-700 text-amber-800';

  return (
    <span
      className={`inline-flex whitespace-nowrap border px-2 py-1 text-[11px] font-semibold ${tone}`}
    >
      {paymentStatusLabel(status)}
    </span>
  );
}

async function PaymentsList({
  searchParams,
}: {
  searchParams: Promise<ListQuery>;
}) {
  const user = await fetchCurrentUser();

  if (!user) redirect('/login?next=/payments');
  if (!user.isSuperAdmin && !hasPermission(user, 'payments:read')) {
    redirect('/dashboard');
  }

  const query = await searchParams;
  const page = parsePage(first(query.page));
  const limit = parseLimit(first(query.limit));
  const search = first(query.search).trim();
  const status = first(query.status);
  const provider = first(query.provider);
  const from = first(query.from);
  const to = first(query.to);

  const filters = {
    ...(search ? { search } : {}),
    ...(isPaymentStatus(status) ? { status } : {}),
    ...(isPaymentProvider(provider) ? { provider } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const apiFilters = {
    ...filters,
    ...(from ? { from: dateBoundary(from, 'start') ?? '' } : {}),
    ...(to ? { to: dateBoundary(to, 'end') ?? '' } : {}),
  };

  let res: Response;
  try {
    res = await authFetch(`/payments?${listApiQuery(apiFilters, page, limit)}`);
  } catch {
    throw new Error('Failed to fetch payments: network error');
  }

  if (res.status === 401) {
    redirect(
      `/login?next=${encodeURIComponent(
        listPageHref('/payments', page, limit, filters),
      )}`,
    );
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch payments: ${res.status}`);

  const result = (await res.json()) as PaymentPage;
  const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

  if (result.page > totalPages) {
    redirect(listPageHref('/payments', totalPages, limit, filters));
  }

  const fields: FilterField[] = [
    {
      type: 'text',
      name: 'search',
      label: 'Tìm kiếm',
      placeholder: 'Mã giao dịch hoặc mã PSP',
    },
    {
      type: 'select',
      name: 'status',
      label: 'Trạng thái',
      options: PAYMENT_STATUS_OPTIONS,
    },
    {
      type: 'select',
      name: 'provider',
      label: 'Cổng thanh toán',
      options: PAYMENT_PROVIDER_OPTIONS,
    },
    { type: 'date', name: 'from', label: 'Từ ngày' },
    { type: 'date', name: 'to', label: 'Đến ngày' },
  ];

  return (
    <WorkspacePage
      eyebrow="Quản trị"
      title="Lịch sử thanh toán"
      intro="Theo dõi các lần thanh toán, cổng xử lý, trạng thái và mã giao dịch từ PSP."
    >
      <FilterForm
        action="/payments"
        limit={limit}
        fields={fields}
        values={{ search, status, provider, from, to }}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
        <p className="text-[13px] text-muted">
          {result.total} giao dịch · Trang {result.page}/{totalPages}
        </p>

        <PageSizeForm action="/payments" limit={limit} filters={filters} />
      </div>

      {result.items.length > 0 ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[1120px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLASS}>Thời gian</th>
                <th className={TH_CLASS}>Đơn hàng</th>
                <th className={TH_CLASS}>Cổng</th>
                <th className={`${TH_CLASS} text-right`}>Số tiền</th>
                <th className={TH_CLASS}>Trạng thái</th>
                <th className={TH_CLASS}>Mã giao dịch</th>
                <th className={TH_CLASS}>Mã PSP</th>
                <th className={TH_CLASS}>Đã thanh toán</th>
              </tr>
            </thead>

            <tbody>
              {result.items.map((payment) => (
                <tr key={payment.id}>
                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                    {formatPaymentTimestamp(payment.createdAt)}
                  </td>
                  <td className={TD_CLASS}>
                    <span className="font-mono text-[11px]">
                      {payment.orderId}
                    </span>
                  </td>
                  <td className={TD_CLASS}>
                    {paymentProviderLabel(payment.provider)}
                  </td>
                  <td
                    className={`${TD_CLASS} whitespace-nowrap text-right tabular-nums`}
                  >
                    {formatVND(payment.amount)}
                  </td>
                  <td className={TD_CLASS}>
                    <StatusBadge status={payment.status} />
                    {payment.responseCode && (
                      <p className="mt-1 font-mono text-[11px] text-muted">
                        response: {payment.responseCode}
                      </p>
                    )}
                  </td>
                  <td className={TD_CLASS}>
                    <span className="font-mono text-[11px]">
                      {payment.transactionRef}
                    </span>
                  </td>
                  <td className={TD_CLASS}>
                    <span className="font-mono text-[11px]">
                      {payment.providerTransactionNo ?? '—'}
                    </span>
                    {payment.bankCode && (
                      <p className="mt-1 text-[11px] text-muted">
                        Bank: {payment.bankCode}
                      </p>
                    )}
                  </td>
                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                    {formatPaymentTimestamp(payment.paidAt)}
                    {payment.expiresAt && (
                      <p className="mt-1 text-[11px] text-muted">
                        Hết hạn: {formatPaymentTimestamp(payment.expiresAt)}
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 text-[13px] leading-6 text-muted">
          Không có giao dịch nào phù hợp với bộ lọc.
        </p>
      )}

      <PaginationNav
        path="/payments"
        page={result.page}
        limit={limit}
        totalPages={totalPages}
        label="Phân trang lịch sử thanh toán"
        filters={filters}
      />
    </WorkspacePage>
  );
}

export default function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<ListQuery>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <PaymentsList searchParams={searchParams} />
    </Suspense>
  );
}
