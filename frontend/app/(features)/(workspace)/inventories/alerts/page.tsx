import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { WorkspacePage } from '@/components/layout/WorkspaceShell';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import { authFetch } from '@/lib/auth';
import { first } from '@/lib/list-filters';
import {
  alertExpiryLabel,
  alertsHref,
  formatAlertDate,
  MAX_ALERT_LIMIT,
  parseExpiryWarningDays,
  parseLowStockThreshold,
  type InventoryAlerts,
} from '@/lib/inventory-alerts';

const TH_CLASS =
  'border-b border-rule py-2 pr-4 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted';
const TD_CLASS = 'border-b border-rule py-4 pr-4 align-top';
const CARD_CLASS = 'bg-paper px-5 py-4';
const LABEL_CLASS =
  'text-[11px] font-semibold uppercase tracking-[0.16em] text-muted';
const VALUE_CLASS = 'mt-1 text-[20px] font-semibold tabular-nums';
const SECTION_TITLE_CLASS =
  'text-[11px] font-semibold uppercase tracking-[0.16em] text-muted';

type Search = {
  threshold?: string | string[];
  days?: string | string[];
};

async function InventoryAlertsView({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const user = await fetchCurrentUser();

  if (!user) redirect('/login?next=/inventories/alerts');
  if (!user.isSuperAdmin && !hasPermission(user, 'inventories:read')) {
    redirect('/dashboard');
  }

  const query = await searchParams;
  const threshold = parseLowStockThreshold(first(query.threshold));
  const days = parseExpiryWarningDays(first(query.days));
  const params = new URLSearchParams({
    threshold: String(threshold),
    days: String(days),
    limit: String(MAX_ALERT_LIMIT),
  });
  const listHref = alertsHref(threshold, days);

  let res: Response;
  try {
    res = await authFetch(`/inventories/alerts?${params.toString()}`);
  } catch {
    throw new Error('Failed to fetch inventory alerts: network error');
  }

  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(listHref)}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) {
    throw new Error(`Failed to fetch inventory alerts: ${res.status}`);
  }

  const alerts = (await res.json()) as InventoryAlerts;
  const expiredCount = alerts.expiringBatches.filter(
    (batch) => batch.daysRemaining < 0,
  ).length;
  const expiringCount = alerts.expiringBatches.length - expiredCount;

  return (
    <WorkspacePage
      eyebrow="Không gian làm việc"
      title="Cảnh báo tồn kho"
      intro="Sản phẩm có tổng tồn dưới ngưỡng và các lô còn hàng sắp hết hạn hoặc đã hết hạn. Điều chỉnh ngưỡng để phù hợp từng giai đoạn."
    >
      <form
        method="get"
        action="/inventories/alerts"
        className="mt-5 flex flex-wrap items-end gap-3 border-b border-rule pb-4"
      >
        <label className="text-[13px] text-muted">
          Ngưỡng tồn thấp
          <input
            type="number"
            name="threshold"
            min={1}
            max={1000}
            defaultValue={threshold}
            className="mt-1 block w-36 border border-rule bg-paper px-3 py-2 text-[13px] focus:border-ink"
          />
        </label>
        <label className="text-[13px] text-muted">
          Cận hạn trong
          <select
            name="days"
            defaultValue={String(days)}
            className="mt-1 block border border-rule bg-paper px-3 py-2 text-[13px] focus:border-ink"
          >
            {[7, 15, 30, 60, 90, 180, 365].map((option) => (
              <option key={option} value={option}>
                {option} ngày tới
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="border border-ink bg-ink px-4 py-2 text-[13px] font-semibold text-paper transition-colors hover:bg-accent"
        >
          Xem cảnh báo
        </button>
        <Link
          href="/inventories"
          className="px-1 py-2 text-[13px] text-muted hover:text-accent hover:underline"
        >
          Về tồn kho
        </Link>
      </form>

      <dl className="mt-6 grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3">
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Tồn thấp</dt>
          <dd className={VALUE_CLASS}>{alerts.lowStock.length}</dd>
          <p className="mt-1 text-[12px] text-muted">
            Tổng tồn ≤ {alerts.threshold}
          </p>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Lô cận hạn</dt>
          <dd className={VALUE_CLASS}>{expiringCount}</dd>
          <p className="mt-1 text-[12px] text-muted">
            Trong {alerts.days} ngày tới
          </p>
        </div>
        <div className={CARD_CLASS}>
          <dt className={LABEL_CLASS}>Lô đã hết hạn</dt>
          <dd className={VALUE_CLASS}>{expiredCount}</dd>
          <p className="mt-1 text-[12px] text-muted">Còn hàng trong kho</p>
        </div>
      </dl>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-3">
          <h2 className={SECTION_TITLE_CLASS}>Sản phẩm tồn thấp</h2>
          <p className="text-[13px] text-muted">
            {alerts.lowStock.length} sản phẩm
          </p>
        </div>

        {alerts.lowStock.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-[13px]">
              <thead>
                <tr>
                  <th className={TH_CLASS}>Sản phẩm</th>
                  <th className={TH_CLASS}>SKU</th>
                  <th className={`${TH_CLASS} text-right`}>Tổng tồn</th>
                  <th className={`${TH_CLASS} text-right`}>Số lô</th>
                  <th className={TH_CLASS}>Hạn dùng gần nhất</th>
                </tr>
              </thead>
              <tbody>
                {alerts.lowStock.map((item) => (
                  <tr key={item.productId}>
                    <td className={`${TD_CLASS} font-medium`}>
                      <Link
                        href={`/products/${item.productId}`}
                        className="hover:text-accent hover:underline"
                      >
                        {item.productName}
                      </Link>
                    </td>
                    <td className={`${TD_CLASS} text-muted`}>
                      {item.productSku ?? '—'}
                    </td>
                    <td className={`${TD_CLASS} text-right tabular-nums`}>
                      <span
                        className={
                          item.totalQuantity === 0
                            ? 'font-semibold text-red-700'
                            : 'font-semibold text-amber-800'
                        }
                      >
                        {item.totalQuantity}
                      </span>
                    </td>
                    <td className={`${TD_CLASS} text-right tabular-nums`}>
                      {item.batchCount}
                    </td>
                    <td className={`${TD_CLASS} whitespace-nowrap`}>
                      {formatAlertDate(item.nearestExpiry)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-[13px] leading-6 text-muted">
            Không có sản phẩm nào dưới ngưỡng tồn {alerts.threshold}.
          </p>
        )}
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-3">
          <h2 className={SECTION_TITLE_CLASS}>Lô cận hạn & hết hạn</h2>
          <p className="text-[13px] text-muted">
            {alerts.expiringBatches.length} lô còn hàng
          </p>
        </div>

        {alerts.expiringBatches.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-[13px]">
              <thead>
                <tr>
                  <th className={TH_CLASS}>Sản phẩm</th>
                  <th className={TH_CLASS}>SKU</th>
                  <th className={TH_CLASS}>Số lô</th>
                  <th className={`${TH_CLASS} text-right`}>Số lượng</th>
                  <th className={TH_CLASS}>Hạn dùng</th>
                  <th className={`${TH_CLASS} text-right`}>Còn lại</th>
                  <th className={TH_CLASS}>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {alerts.expiringBatches.map((batch) => {
                  const expired = batch.daysRemaining < 0;

                  return (
                    <tr key={batch.batchId}>
                      <td className={`${TD_CLASS} font-medium`}>
                        <Link
                          href={`/inventories/batches/${batch.batchId}`}
                          className="hover:text-accent hover:underline"
                        >
                          {batch.productName}
                        </Link>
                      </td>
                      <td className={`${TD_CLASS} text-muted`}>
                        {batch.productSku ?? '—'}
                      </td>
                      <td className={`${TD_CLASS} whitespace-nowrap`}>
                        {batch.lotNumber}
                      </td>
                      <td className={`${TD_CLASS} text-right tabular-nums`}>
                        {batch.quantity}
                      </td>
                      <td className={`${TD_CLASS} whitespace-nowrap`}>
                        {formatAlertDate(batch.expiresAt)}
                      </td>
                      <td className={`${TD_CLASS} text-right tabular-nums`}>
                        {alertExpiryLabel(batch.daysRemaining)}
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
          <p className="mt-4 text-[13px] leading-6 text-muted">
            Không có lô nào cận hạn hoặc hết hạn trong {alerts.days} ngày tới.
          </p>
        )}
      </section>
    </WorkspacePage>
  );
}

export default function InventoryAlertsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <InventoryAlertsView searchParams={searchParams} />
    </Suspense>
  );
}
