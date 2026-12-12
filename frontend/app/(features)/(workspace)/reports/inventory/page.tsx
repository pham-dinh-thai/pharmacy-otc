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
  formatReportDate,
  inventoryExportHref,
  type InventoryReport,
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
  page?: string | string[];
  limit?: string | string[];
};

async function InventoryReportView({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const user = await fetchCurrentUser();

  if (!user) redirect('/login?next=/reports/inventory');
  if (!user.isSuperAdmin && !hasPermission(user, 'reports:view_inventory')) {
    redirect('/dashboard');
  }

  const query = await searchParams;
  const page = parsePage(first(query.page));
  const limit = parseLimit(first(query.limit));
  const listHref = listPageHref('/reports/inventory', page, limit);

  let res: Response;
  try {
    res = await authFetch(
      `/reports/inventory?${listApiQuery({}, page, limit)}`,
    );
  } catch {
    throw new Error('Failed to fetch inventory report: network error');
  }

  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(listHref)}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch inventory report: ${res.status}`);

  const report = (await res.json()) as InventoryReport;
  const totalPages = Math.max(1, Math.ceil(report.total / report.limit));

  if (report.page > totalPages) {
    redirect(listPageHref('/reports/inventory', totalPages, limit));
  }

  const canExport = user.isSuperAdmin || hasPermission(user, 'reports:export');

  return (
    <WorkspacePage
      eyebrow="Không gian làm việc"
      title="Báo cáo tồn kho & giá trị tồn"
      intro="Chỉ tính các lô còn hàng của sản phẩm chưa xoá. Giá trị tồn dùng giá nhập theo từng lô."
    >
      <ReportTabs tabs={visibleReportTabs(user)} />

      <dl className="mt-6 grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Sản phẩm có tồn</dt>
          <dd className={VALUE_CLASS}>{report.summary.productCount}</dd>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Số lô</dt>
          <dd className={VALUE_CLASS}>{report.summary.batchCount}</dd>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Tổng số lượng</dt>
          <dd className={VALUE_CLASS}>{report.summary.totalQuantity}</dd>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Giá trị tồn</dt>
          <dd className={VALUE_CLASS}>
            {formatVND(Number(report.summary.stockValue))}
          </dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
        <p className="text-[13px] text-muted">
          {report.total} sản phẩm · Trang {report.page}/{totalPages}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <PageSizeForm action="/reports/inventory" limit={limit} />
          {canExport && (
            <Link
              href={inventoryExportHref()}
              className="border border-rule px-4 py-2 text-[13px] font-semibold text-muted transition-colors hover:border-ink hover:text-ink"
            >
              Xuất CSV
            </Link>
          )}
        </div>
      </div>

      {report.items.length > 0 ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLASS}>Sản phẩm</th>
                <th className={TH_CLASS}>SKU</th>
                <th className={`${TH_CLASS} text-right`}>Tổng tồn</th>
                <th className={`${TH_CLASS} text-right`}>Số lô</th>
                <th className={TH_CLASS}>Hạn dùng gần nhất</th>
                <th className={`${TH_CLASS} text-right`}>Giá trị tồn</th>
              </tr>
            </thead>
            <tbody>
              {report.items.map((item) => (
                <tr key={item.productId}>
                  <td className={`${TD_CLASS} font-medium`}>
                    {item.productName}
                  </td>
                  <td className={`${TD_CLASS} text-muted`}>
                    {item.productSku ?? '—'}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {item.totalQuantity}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {item.batchCount}
                  </td>
                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                    {formatReportDate(item.nearestExpiry)}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums`}>
                    {formatVND(Number(item.stockValue))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 text-[13px] leading-6 text-muted">
          Chưa có lô hàng nào còn tồn.
        </p>
      )}

      <PaginationNav
        path="/reports/inventory"
        page={report.page}
        limit={limit}
        totalPages={totalPages}
        label="Phân trang báo cáo tồn kho"
      />
    </WorkspacePage>
  );
}

export default function InventoryReportPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <InventoryReportView searchParams={searchParams} />
    </Suspense>
  );
}
