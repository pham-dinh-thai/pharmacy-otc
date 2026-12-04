import { Suspense } from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { WorkspacePage } from '@/components/layout/WorkspaceShell';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import {
  auditActorLabel,
  auditStatusLabel,
  entityTypeLabel,
  formatAuditTimestamp,
  type AuditLogDetail,
  type AuditSnapshot,
} from '@/lib/audit-logs';
import { authFetch } from '@/lib/auth';
import { first } from '@/lib/list-filters';

const LABEL_CLASS =
  'text-[11px] font-semibold uppercase tracking-[0.14em] text-muted';
const VALUE_CLASS = 'mt-1 break-words text-[13px]';

function JsonBlock({
  title,
  value,
}: {
  title: string;
  value: AuditSnapshot | null;
}) {
  return (
    <section>
      <h2 className="text-[13px] font-semibold">{title}</h2>
      {value && Object.keys(value).length > 0 ? (
        <pre className="mt-2 max-h-[420px] overflow-auto border border-rule bg-surface p-3 font-mono text-[12px] leading-5">
          {JSON.stringify(value, null, 2)}
        </pre>
      ) : (
        <p className="mt-2 text-[13px] text-muted">Không có dữ liệu.</p>
      )}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="bg-paper px-5 py-4">
      <dt className={LABEL_CLASS}>{label}</dt>
      <dd className={VALUE_CLASS}>{children}</dd>
    </div>
  );
}

async function AuditLogDetailView({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const user = await fetchCurrentUser();
  const { id } = await params;
  const query = await searchParams;
  const returnTo = first(query.returnTo);
  const safeReturnTo =
    returnTo.startsWith('/audit-logs') && !returnTo.startsWith('//')
      ? returnTo
      : '/audit-logs';

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/audit-logs/${id}`)}`);
  }
  if (!user.isSuperAdmin && !hasPermission(user, 'audit_logs:read')) {
    redirect('/dashboard');
  }

  let res: Response;
  try {
    res = await authFetch(`/audit-logs/${id}`);
  } catch {
    throw new Error('Failed to fetch audit log: network error');
  }

  if (res.status === 404) notFound();
  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(`/audit-logs/${id}`)}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) throw new Error(`Failed to fetch audit log: ${res.status}`);

  const log = (await res.json()) as AuditLogDetail;
  const statusTone =
    log.status === 'success'
      ? 'border-emerald-700 text-emerald-800'
      : log.status === 'failed'
        ? 'border-red-600 text-red-700'
        : 'border-amber-700 text-amber-800';

  return (
    <WorkspacePage
      eyebrow="Quản trị"
      title={log.action}
      intro={`${entityTypeLabel(log.entityType)} · ${formatAuditTimestamp(log.occurredAt)}`}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={safeReturnTo}
          className="text-[13px] font-medium text-accent hover:underline"
        >
          ← Về danh sách nhật ký
        </Link>
        <span
          className={`inline-flex border px-2 py-1 text-[11px] font-semibold ${statusTone}`}
        >
          {auditStatusLabel(log.status)}
        </span>
      </div>

      <dl className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Thời gian">{formatAuditTimestamp(log.occurredAt)}</Field>
        <Field label="Người thực hiện">
          {auditActorLabel(log)}
          <span className="ml-1 text-muted">
            ({log.actorType === 'user' ? 'người dùng' : 'hệ thống'})
          </span>
        </Field>
        <Field label="Hành động">
          <span className="font-mono">{log.action}</span>
        </Field>
        <Field label="Đối tượng">{entityTypeLabel(log.entityType)}</Field>
        <Field label="ID đối tượng">
          <span className="font-mono text-[12px]">{log.entityId ?? '—'}</span>
        </Field>
        <Field label="Actor ID">
          <span className="font-mono text-[12px]">{log.actorId ?? '—'}</span>
        </Field>
        <Field label="Lý do">{log.reason ?? '—'}</Field>
        <Field label="Mã lỗi">{log.errorCode ?? '—'}</Field>
        <Field label="Thông báo lỗi">{log.errorMessage ?? '—'}</Field>
        <Field label="Địa chỉ IP">{log.ipAddress ?? '—'}</Field>
        <Field label="Request ID">
          <span className="font-mono text-[12px]">{log.requestId ?? '—'}</span>
        </Field>
        <Field label="User agent">{log.userAgent ?? '—'}</Field>
      </dl>

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-2">
        <JsonBlock title="Trước thay đổi" value={log.before} />
        <JsonBlock title="Sau thay đổi" value={log.after} />
      </div>

      <div className="mt-8">
        <JsonBlock title="Metadata" value={log.metadata} />
      </div>
    </WorkspacePage>
  );
}

export default function AuditLogDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <AuditLogDetailView params={params} searchParams={searchParams} />
    </Suspense>
  );
}
