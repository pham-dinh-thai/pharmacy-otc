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
import {
  ACTOR_TYPE_OPTIONS,
  AUDIT_STATUS_OPTIONS,
  ENTITY_TYPE_OPTIONS,
  auditActorLabel,
  auditStatusLabel,
  entityTypeLabel,
  formatAuditTimestamp,
  type AuditLogPage,
  type AuditStatus,
} from '@/lib/audit-logs';
import { authFetch } from '@/lib/auth';
import { dateBoundary, first, listApiQuery } from '@/lib/list-filters';
import { listPageHref, parseLimit, parsePage } from '@/lib/pagination';

const TH_CLASS =
  'border-b border-rule py-2 pr-4 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted';
const TD_CLASS = 'border-b border-rule py-4 pr-4 align-top';

type ListQuery = {
  action?: string | string[];
  actorType?: string | string[];
  entityType?: string | string[];
  entityId?: string | string[];
  status?: string | string[];
  from?: string | string[];
  to?: string | string[];
  page?: string | string[];
  limit?: string | string[];
};

function StatusBadge({ status }: { status: AuditStatus }) {
  const tone =
    status === 'success'
      ? 'border-emerald-700 text-emerald-800'
      : status === 'failed'
        ? 'border-red-600 text-red-700'
        : 'border-amber-700 text-amber-800';

  return (
    <span
      className={`inline-flex whitespace-nowrap border px-2 py-1 text-[11px] font-semibold ${tone}`}
    >
      {auditStatusLabel(status)}
    </span>
  );
}

function isActorType(value: string): value is 'user' | 'system' {
  return value === 'user' || value === 'system';
}

function isAuditStatus(value: string): value is AuditStatus {
  return value === 'success' || value === 'failed' || value === 'timeout';
}

function isEntityType(
  value: string,
): value is (typeof ENTITY_TYPE_OPTIONS)[number]['value'] {
  return ENTITY_TYPE_OPTIONS.some(
    (option) => option.value !== '' && option.value === value,
  );
}

async function AuditLogsList({
  searchParams,
}: {
  searchParams: Promise<ListQuery>;
}) {
  const user = await fetchCurrentUser();

  if (!user) redirect('/login?next=/audit-logs');
  if (!user.isSuperAdmin && !hasPermission(user, 'audit_logs:read')) {
    redirect('/dashboard');
  }

  const query = await searchParams;
  const page = parsePage(first(query.page));
  const limit = parseLimit(first(query.limit));
  const action = first(query.action).trim();
  const actorType = first(query.actorType);
  const entityType = first(query.entityType);
  const entityId = first(query.entityId).trim();
  const status = first(query.status);
  const from = first(query.from);
  const to = first(query.to);

  const filters = {
    ...(action ? { action } : {}),
    ...(isActorType(actorType) ? { actorType } : {}),
    ...(isEntityType(entityType) ? { entityType } : {}),
    ...(entityId ? { entityId } : {}),
    ...(isAuditStatus(status) ? { status } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const apiFilters = {
    ...filters,
    ...(from ? { from: dateBoundary(from, 'start') ?? '' } : {}),
    ...(to ? { to: dateBoundary(to, 'end') ?? '' } : {}),
  };
  const listHref = listPageHref('/audit-logs', page, limit, filters);
  const detailHref = (id: string) =>
    `/audit-logs/${id}?returnTo=${encodeURIComponent(listHref)}`;

  let res: Response;
  try {
    res = await authFetch(
      `/audit-logs?${listApiQuery(apiFilters, page, limit)}`,
    );
  } catch {
    throw new Error('Failed to fetch audit logs: network error');
  }

  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(listHref)}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch audit logs: ${res.status}`);

  const result = (await res.json()) as AuditLogPage;
  const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

  if (result.page > totalPages) {
    redirect(listPageHref('/audit-logs', totalPages, limit, filters));
  }

  const fields: FilterField[] = [
    {
      type: 'text',
      name: 'action',
      label: 'Hành động',
      placeholder: 'create, change_password…',
    },
    {
      type: 'select',
      name: 'actorType',
      label: 'Người thực hiện',
      options: ACTOR_TYPE_OPTIONS,
    },
    {
      type: 'select',
      name: 'entityType',
      label: 'Đối tượng',
      options: ENTITY_TYPE_OPTIONS,
    },
    {
      type: 'select',
      name: 'status',
      label: 'Trạng thái',
      options: AUDIT_STATUS_OPTIONS,
    },
    {
      type: 'text',
      name: 'entityId',
      label: 'ID đối tượng',
      placeholder: 'UUID hoặc mã bản ghi',
    },
    { type: 'date', name: 'from', label: 'Từ ngày' },
    { type: 'date', name: 'to', label: 'Đến ngày' },
  ];

  return (
    <WorkspacePage
      eyebrow="Quản trị"
      title="Nhật ký hoạt động"
      intro="Tra cứu thao tác nghiệp vụ theo người thực hiện, hành động, đối tượng và thời gian."
    >
      <FilterForm
        action="/audit-logs"
        limit={limit}
        fields={fields}
        values={{ action, actorType, entityType, status, entityId, from, to }}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
        <p className="text-[13px] text-muted">
          {result.total} bản ghi · Trang {result.page}/{totalPages}
        </p>

        <PageSizeForm
          action="/audit-logs"
          limit={limit}
          filters={filters}
        />
      </div>

      {result.items.length > 0 ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLASS}>Thời gian</th>
                <th className={TH_CLASS}>Người thực hiện</th>
                <th className={TH_CLASS}>Hành động</th>
                <th className={TH_CLASS}>Đối tượng</th>
                <th className={TH_CLASS}>Trạng thái</th>
                <th className={TH_CLASS}>Ghi chú</th>
              </tr>
            </thead>

            <tbody>
              {result.items.map((log) => (
                <tr key={log.id}>
                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                    {formatAuditTimestamp(log.occurredAt)}
                  </td>
                  <td className={TD_CLASS}>
                    <p className="font-medium">
                      {auditActorLabel(log)}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      {log.actorType === 'user' ? 'Người dùng' : 'Hệ thống'}
                    </p>
                  </td>
                  <td className={TD_CLASS}>
                    <Link
                      href={detailHref(log.id)}
                      className="font-mono text-[12px] font-semibold text-accent hover:underline"
                    >
                      {log.action}
                    </Link>
                  </td>
                  <td className={TD_CLASS}>
                    <p>{entityTypeLabel(log.entityType)}</p>
                    {log.entityId && (
                      <p className="mt-1 max-w-[220px] truncate font-mono text-[11px] text-muted">
                        {log.entityId}
                      </p>
                    )}
                  </td>
                  <td className={TD_CLASS}>
                    <StatusBadge status={log.status} />
                  </td>
                  <td className={`${TD_CLASS} max-w-[260px]`}>
                    <p className="text-[12px] text-muted">
                      {log.reason ?? log.errorMessage ?? '—'}
                    </p>
                    <Link
                      href={detailHref(log.id)}
                      className="mt-1 inline-block text-[12px] font-medium text-accent hover:underline"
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
          Không có bản ghi nào phù hợp với bộ lọc.
        </p>
      )}

      <PaginationNav
        path="/audit-logs"
        page={result.page}
        limit={limit}
        totalPages={totalPages}
        label="Phân trang nhật ký hoạt động"
        filters={filters}
      />
    </WorkspacePage>
  );
}

export default function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<ListQuery>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <AuditLogsList searchParams={searchParams} />
    </Suspense>
  );
}
