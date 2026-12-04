import { Suspense } from 'react';
import Link from 'next/link';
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
import {
  NOTIFICATION_TYPE_OPTIONS,
  formatNotificationTimestamp,
  notificationPreview,
  notificationTypeLabel,
  type NotificationPage,
  type NotificationType,
} from '@/lib/notifications';
import { listPageHref, parseLimit, parsePage } from '@/lib/pagination';

const TH_CLASS =
  'border-b border-rule py-2 pr-4 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted';
const TD_CLASS = 'border-b border-rule py-4 pr-4 align-top';

type ListQuery = {
  search?: string | string[];
  type?: string | string[];
  from?: string | string[];
  to?: string | string[];
  page?: string | string[];
  limit?: string | string[];
};

function isNotificationType(value: string): value is NotificationType {
  return value === 'email' || value === 'sms';
}

async function NotificationsList({
  searchParams,
}: {
  searchParams: Promise<ListQuery>;
}) {
  const user = await fetchCurrentUser();

  if (!user) redirect('/login?next=/notifications');
  if (!user.isSuperAdmin && !hasPermission(user, 'notifications:read')) {
    redirect('/dashboard');
  }

  const query = await searchParams;
  const page = parsePage(first(query.page));
  const limit = parseLimit(first(query.limit));
  const search = first(query.search).trim();
  const type = first(query.type);
  const from = first(query.from);
  const to = first(query.to);

  const filters = {
    ...(search ? { search } : {}),
    ...(isNotificationType(type) ? { type } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const apiFilters = {
    ...filters,
    ...(from ? { from: dateBoundary(from, 'start') ?? '' } : {}),
    ...(to ? { to: dateBoundary(to, 'end') ?? '' } : {}),
  };
  const listHref = listPageHref('/notifications', page, limit, filters);
  const detailHref = (id: string) =>
    `/notifications/${id}?returnTo=${encodeURIComponent(listHref)}`;

  let res: Response;
  try {
    res = await authFetch(
      `/notifications?${listApiQuery(apiFilters, page, limit)}`,
    );
  } catch {
    throw new Error('Failed to fetch notifications: network error');
  }

  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(listHref)}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch notifications: ${res.status}`);

  const result = (await res.json()) as NotificationPage;
  const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

  if (result.page > totalPages) {
    redirect(listPageHref('/notifications', totalPages, limit, filters));
  }

  const fields: FilterField[] = [
    {
      type: 'text',
      name: 'search',
      label: 'Tìm kiếm',
      placeholder: 'Người nhận hoặc tiêu đề',
    },
    {
      type: 'select',
      name: 'type',
      label: 'Kênh gửi',
      options: NOTIFICATION_TYPE_OPTIONS,
    },
    { type: 'date', name: 'from', label: 'Từ ngày' },
    { type: 'date', name: 'to', label: 'Đến ngày' },
  ];

  return (
    <WorkspacePage
      eyebrow="Quản trị"
      title="Lịch sử thông báo"
      intro="Theo dõi email/SMS đã gửi, người nhận và thời điểm gửi."
    >
      <FilterForm
        action="/notifications"
        limit={limit}
        fields={fields}
        values={{ search, type, from, to }}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
        <p className="text-[13px] text-muted">
          {result.total} thông báo · Trang {result.page}/{totalPages}
        </p>

        <PageSizeForm
          action="/notifications"
          limit={limit}
          filters={filters}
        />
      </div>

      {result.items.length > 0 ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLASS}>Thời gian</th>
                <th className={TH_CLASS}>Kênh</th>
                <th className={TH_CLASS}>Người nhận</th>
                <th className={TH_CLASS}>Tiêu đề</th>
                <th className={TH_CLASS}>Nội dung</th>
                <th className={TH_CLASS}>Hành động</th>
              </tr>
            </thead>

            <tbody>
              {result.items.map((notification) => (
                <tr key={notification.id}>
                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                    {formatNotificationTimestamp(notification.createdAt)}
                  </td>
                  <td className={TD_CLASS}>
                    <span className="inline-flex whitespace-nowrap border border-rule px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                      {notificationTypeLabel(notification.type)}
                    </span>
                  </td>
                  <td className={TD_CLASS}>
                    <span className="font-mono text-[12px]">
                      {notification.to}
                    </span>
                  </td>
                  <td className={TD_CLASS}>
                    <Link
                      href={detailHref(notification.id)}
                      className="font-semibold text-accent hover:underline"
                    >
                      {notification.subject}
                    </Link>
                  </td>
                  <td className={`${TD_CLASS} max-w-[360px] text-muted`}>
                    <p className="text-[12px] leading-5">
                      {notificationPreview(notification.text)}
                    </p>
                  </td>
                  <td className={TD_CLASS}>
                    <Link
                      href={detailHref(notification.id)}
                      className="whitespace-nowrap text-[12px] font-medium text-accent hover:underline"
                    >
                      Chi tiết
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 text-[13px] leading-6 text-muted">
          Không có thông báo nào phù hợp với bộ lọc.
        </p>
      )}

      <PaginationNav
        path="/notifications"
        page={result.page}
        limit={limit}
        totalPages={totalPages}
        label="Phân trang lịch sử thông báo"
        filters={filters}
      />
    </WorkspacePage>
  );
}

export default function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<ListQuery>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <NotificationsList searchParams={searchParams} />
    </Suspense>
  );
}
