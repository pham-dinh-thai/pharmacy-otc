import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { WorkspacePage } from '@/components/layout/WorkspaceShell';
import { ReportTabs } from '@/components/reports/ReportTabs';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import { authFetch } from '@/lib/auth';
import { first } from '@/lib/list-filters';
import {
  formatPercent,
  parseGroupBy,
  reportPeriodLabel,
  resolveSalesRange,
  salesExportHref,
  type SalesReport,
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

type Search = {
  from?: string | string[];
  to?: string | string[];
  groupBy?: string | string[];
};

async function SalesReportView({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const user = await fetchCurrentUser();

  if (!user) redirect('/login?next=/reports');
  if (!user.isSuperAdmin && !hasPermission(user, 'reports:view_sales')) {
    redirect('/dashboard');
  }

  const query = await searchParams;
  const range = resolveSalesRange(first(query.from), first(query.to));
  const groupBy = parseGroupBy(first(query.groupBy));
  const params = new URLSearchParams({
    from: range.from,
    to: range.to,
    groupBy,
  });

  let res: Response;
  try {
    res = await authFetch(`/reports/sales?${params.toString()}`);
  } catch {
    throw new Error('Failed to fetch sales report: network error');
  }

  if (res.status === 401) redirect('/login?next=/reports');
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch sales report: ${res.status}`);

  const report = (await res.json()) as SalesReport;
  const canExport = user.isSuperAdmin || hasPermission(user, 'reports:export');

  return (
    <WorkspacePage
      eyebrow="Không gian làm việc"
      title="Báo cáo doanh thu & lợi nhuận gộp"
      intro="Chỉ tính các đơn đã hoàn tất. Doanh thu là tiền hàng, chưa gồm phí giao; giá vốn lấy theo lô đã xuất."
    >
      <ReportTabs tabs={visibleReportTabs(user)} />

      <form
        method="get"
        action="/reports"
        className="mt-5 flex flex-wrap items-end gap-3 border-b border-rule pb-4"
      >
        <label className="text-[13px] text-muted">
          Từ ngày
          <input
            type="date"
            name="from"
            defaultValue={range.from}
            className="mt-1 block border border-rule bg-paper px-3 py-2 text-[13px] focus:border-ink"
          />
        </label>
        <label className="text-[13px] text-muted">
          Đến ngày
          <input
            type="date"
            name="to"
            defaultValue={range.to}
            className="mt-1 block border border-rule bg-paper px-3 py-2 text-[13px] focus:border-ink"
          />
        </label>
        <label className="text-[13px] text-muted">
          Nhóm theo
          <select
            name="groupBy"
            defaultValue={groupBy}
            className="mt-1 block border border-rule bg-paper px-3 py-2 text-[13px] focus:border-ink"
          >
            <option value="day">Ngày</option>
            <option value="month">Tháng</option>
          </select>
        </label>
        <button
          type="submit"
          className="border border-ink bg-ink px-4 py-2 text-[13px] font-semibold text-paper transition-colors hover:bg-accent"
        >
          Xem báo cáo
        </button>
        {canExport && (
          <Link
            href={salesExportHref(report.from, report.to, report.groupBy)}
            className="border border-rule px-4 py-2 text-[13px] font-semibold text-muted transition-colors hover:border-ink hover:text-ink"
          >
            Xuất CSV
          </Link>
        )}
      </form>

      <dl className="mt-6 grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Doanh thu</dt>
          <dd className={VALUE_CLASS}>
            {formatVND(Number(report.summary.revenue))}
          </dd>
          <p className="mt-1 text-[12px] text-muted">
            {report.summary.orderCount} đơn hoàn tất
          </p>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Giá vốn</dt>
          <dd className={VALUE_CLASS}>
            {formatVND(Number(report.summary.cost))}
          </dd>
          <p className="mt-1 text-[12px] text-muted">Theo lô đã xuất</p>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Lợi nhuận gộp</dt>
          <dd className={VALUE_CLASS}>
            {formatVND(Number(report.summary.grossProfit))}
          </dd>
          <p className="mt-1 text-[12px] text-muted">
            Tỷ lệ {formatPercent(report.summary.grossMarginPercent)}
          </p>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Phí giao hàng</dt>
          <dd className={VALUE_CLASS}>
            {formatVND(Number(report.summary.shippingRevenue))}
          </dd>
          <p className="mt-1 text-[12px] text-muted">Không tính vào lợi nhuận</p>
        </div>
      </dl>

      {report.buckets.length > 0 ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLASS}>Kỳ</th>
                <th className={`${TH_CLASS} text-right`}>Số đơn</th>
                <th className={`${TH_CLASS} text-right`}>Doanh thu</th>
                <th className={`${TH_CLASS} text-right`}>Phí giao</th>
                <th className={`${TH_CLASS} text-right`}>Giá vốn</th>
                <th className={`${TH_CLASS} text-right`}>Lợi nhuận gộp</th>
                <th className={`${TH_CLASS} text-right`}>Tỷ lệ</th>
              </tr>
            </thead>
            <tbody>
              {report.buckets.map((bucket) => (
                <tr key={bucket.period}>
                  <td className={`${TD_CLASS} whitespace-nowrap font-medium`}>
                    {reportPeriodLabel(bucket.period, report.groupBy)}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {bucket.orderCount}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {formatVND(Number(bucket.revenue))}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {formatVND(Number(bucket.shippingRevenue))}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {formatVND(Number(bucket.cost))}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {formatVND(Number(bucket.grossProfit))}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {formatPercent(bucket.grossMarginPercent)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 text-[13px] leading-6 text-muted">
          Không có đơn hoàn tất trong khoảng thời gian này.
        </p>
      )}
    </WorkspacePage>
  );
}

export default function SalesReportPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <SalesReportView searchParams={searchParams} />
    </Suspense>
  );
}
