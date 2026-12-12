import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { WorkspacePage } from '@/components/layout/WorkspaceShell';
import { PageSizeForm } from '@/components/pagination/PageSizeForm';
import { PaginationNav } from '@/components/pagination/PaginationNav';
import { ReportTabs } from '@/components/reports/ReportTabs';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import { authFetch } from '@/lib/auth';
import { first, listApiQuery } from '@/lib/list-filters';
import { listPageHref, parseLimit, parsePage } from '@/lib/pagination';
import {
  expiryExportHref,
  formatReportDate,
  type ExpiryReport,
  visibleReportTabs,
} from '@/lib/reports';
import { formatVND } from '@/lib/utils';

const TH_CLASS =
  'border-b border-rule py-2 pr-4 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted';
const TD_CLASS = 'border-b border-rule py-4 pr-4 align-top';
const CARD_CLASS = 'bg-paper px-5 py-4';
const LABEL_CLASS =
  'text-[11px] font-semibold uppercase tracking-[0.16em] text-muted';
const VALUE_CLASS = 'mt-1 text-[20px] font-semibold tabular-nums';

const DAY_OPTIONS = [30, 90, 180, 365] as const;

type Search = {
  days?: string | string[];
  page?: string | string[];
  limit?: string | string[];
};

function parseDays(value: string): number {
  const days = Number(value);

  return (DAY_OPTIONS as readonly number[]).includes(days) ? days : 90;
}

async function ExpiryReportView({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const user = await fetchCurrentUser();

  if (!user) redirect('/login?next=/reports/expiry');
  if (!user.isSuperAdmin && !hasPermission(user, 'reports:view_inventory')) {
    redirect('/dashboard');
  }

  const query = await searchParams;
  const days = parseDays(first(query.days));
  const page = parsePage(first(query.page));
  const limit = parseLimit(first(query.limit));
  const filters = { days: String(days) };
  const listHref = listPageHref('/reports/expiry', page, limit, filters);

  let res: Response;
  try {
    res = await authFetch(
      `/reports/expiry?${listApiQuery(filters, page, limit)}`,
    );
  } catch {
    throw new Error('Failed to fetch expiry report: network error');
  }

  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(listHref)}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch expiry report: ${res.status}`);

  const report = (await res.json()) as ExpiryReport;
  const totalPages = Math.max(1, Math.ceil(report.total / report.limit));

  if (report.page > totalPages) {
    redirect(listPageHref('/reports/expiry', totalPages, limit, filters));
  }

  const canExport = user.isSuperAdmin || hasPermission(user, 'reports:export');

  return (
    <WorkspacePage
      eyebrow="Không gian làm việc"
      title="Báo cáo hàng cận hạn & hết hạn"
      intro="Các lô còn hàng có hạn dùng trong khoảng đã chọn, bao gồm cả lô đã hết hạn."
    >
      <ReportTabs tabs={visibleReportTabs(user)} />

      <form
        method="get"
        action="/reports/expiry"
        className="mt-5 flex flex-wrap items-end gap-3 border-b border-rule pb-4"
      >
        <label className="text-[13px] text-muted">
          Cận hạn trong
          <select
            name="days"
            defaultValue={String(days)}
            className="mt-1 block border border-rule bg-paper px-3 py-2 text-[13px] focus:border-ink"
          >
            {DAY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} ngày tới
              </option>
            ))}
          </select>
        </label>
        <input type="hidden" name="limit" value={limit} />
        <button
          type="submit"
          className="border border-ink bg-ink px-4 py-2 text-[13px] font-semibold text-paper transition-colors hover:bg-accent"
        >
          Xem báo cáo
        </button>
        {canExport && (
          <Link
            href={expiryExportHref(report.days)}
            className="border border-rule px-4 py-2 text-[13px] font-semibold text-muted transition-colors hover:border-ink hover:text-ink"
          >
            Xuất CSV
          </Link>
        )}
      </form>

      <dl className="mt-6 grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Lô đã hết hạn</dt>
          <dd className={VALUE_CLASS}>{report.summary.expiredBatches}</dd>
          <p className="mt-1 text-[12px] text-muted">
            {report.summary.expiredQuantity} sản phẩm
          </p>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Giá trị hết hạn</dt>
          <dd className={VALUE_CLASS}>
            {formatVND(Number(report.summary.expiredValue))}
          </dd>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Lô cận hạn</dt>
          <dd className={VALUE_CLASS}>{report.summary.expiringBatches}</dd>
          <p className="mt-1 text-[12px] text-muted">
            {report.summary.expiringQuantity} sản phẩm
          </p>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Giá trị cận hạn</dt>
          <dd className={VALUE_CLASS}>
            {formatVND(Number(report.summary.expiringValue))}
          </dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
        <p className="text-[13px] text-muted">
          {report.total} lô · Trang {report.page}/{totalPages}
        </p>
        <PageSizeForm
          action="/reports/expiry"
          limit={limit}
          filters={filters}
        />
      </div>

      {report.items.length > 0 ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[1000px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLASS}>Sản phẩm</th>
                <th className={TH_CLASS}>SKU</th>
                <th className={TH_CLASS}>Số lô</th>
                <th className={`${TH_CLASS} text-right`}>Số lượng</th>
                <th className={`${TH_CLASS} text-right`}>Giá trị</th>
                <th className={TH_CLASS}>Hạn dùng</th>
                <th className={`${TH_CLASS} text-right`}>Còn lại</th>
                <th className={TH_CLASS}>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {report.items.map((item) => {
                const expired = item.daysRemaining < 0;

                return (
                  <tr key={item.batchId}>
                    <td className={`${TD_CLASS} font-medium`}>
                      {item.productName}
                    </td>
                    <td className={`${TD_CLASS} text-muted`}>
                      {item.productSku ?? '—'}
                    </td>
                    <td className={`${TD_CLASS} whitespace-nowrap`}>
                      {item.lotNumber}
                    </td>
                    <td className={`${TD_CLASS} text-right tabular-nums`}>
                      {item.quantity}
                    </td>
                    <td className={`${TD_CLASS} text-right tabular-nums`}>
                      {formatVND(Number(item.totalCost))}
                    </td>
                    <td className={`${TD_CLASS} whitespace-nowrap`}>
                      {formatReportDate(item.expiresAt)}
                    </td>
                    <td className={`${TD_CLASS} text-right tabular-nums`}>
                      {expired
                        ? `Quá ${Math.abs(item.daysRemaining)} ngày`
                        : `${item.daysRemaining} ngày`}
                    </td>
                    <td className={TD_CLASS}>
                      <span
                        className={`inline-flex whitespace-nowrap border px-2 py-1 text-[11px] font-semibold ${
                          expired
                            ? 'border-red-600 text-red-700'
                            : 'border-amber-700 text-amber-800'
                        }`}
                      >
                        {expired ? 'Hết hạn' : 'Cận hạn'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 text-[13px] leading-6 text-muted">
          Không có lô nào cận hạn hoặc hết hạn trong khoảng đã chọn.
        </p>
      )}

      <PaginationNav
        path="/reports/expiry"
        page={report.page}
        limit={limit}
        totalPages={totalPages}
        label="Phân trang báo cáo cận hạn"
        filters={filters}
      />
    </WorkspacePage>
  );
}

export default function ExpiryReportPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <ExpiryReportView searchParams={searchParams} />
    </Suspense>
  );
}
