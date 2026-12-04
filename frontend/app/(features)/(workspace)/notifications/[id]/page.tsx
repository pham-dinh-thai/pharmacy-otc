import { Suspense } from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { WorkspacePage } from '@/components/layout/WorkspaceShell';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import { authFetch } from '@/lib/auth';
import { first } from '@/lib/list-filters';
import {
  formatNotificationTimestamp,
  notificationTypeLabel,
  type Notification,
} from '@/lib/notifications';

const LABEL_CLASS =
  'text-[11px] font-semibold uppercase tracking-[0.14em] text-muted';
const VALUE_CLASS = 'mt-1 break-words text-[13px]';

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-paper px-5 py-4">
      <dt className={LABEL_CLASS}>{label}</dt>
      <dd className={VALUE_CLASS}>{children}</dd>
    </div>
  );
}

async function NotificationDetailView({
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
    returnTo.startsWith('/notifications') && !returnTo.startsWith('//')
      ? returnTo
      : '/notifications';

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/notifications/${id}`)}`);
  }
  if (!user.isSuperAdmin && !hasPermission(user, 'notifications:read')) {
    redirect('/dashboard');
  }

  let res: Response;
  try {
    res = await authFetch(`/notifications/${id}`);
  } catch {
    throw new Error('Failed to fetch notification: network error');
  }

  if (res.status === 404) notFound();
  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(`/notifications/${id}`)}`);
  }
  if (res.status === 403) redirect('/dashboard');
  if (!res.ok) {
    throw new Error(`Failed to fetch notification: ${res.status}`);
  }

  const notification = (await res.json()) as Notification;

  return (
    <WorkspacePage
      eyebrow="Quản trị"
      title={notification.subject}
      intro={`${notificationTypeLabel(notification.type)} · ${formatNotificationTimestamp(notification.createdAt)}`}
    >
      <div className="mb-6">
        <Link
          href={safeReturnTo}
          className="text-[13px] font-medium text-accent hover:underline"
        >
          ← Về lịch sử thông báo
        </Link>
      </div>

      <dl className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2">
        <Field label="Kênh gửi">
          {notificationTypeLabel(notification.type)}
        </Field>
        <Field label="Người nhận">
          <span className="font-mono text-[12px]">{notification.to}</span>
        </Field>
        <Field label="Tiêu đề">{notification.subject}</Field>
        <Field label="Thời gian gửi">
          {formatNotificationTimestamp(notification.createdAt)}
        </Field>
      </dl>

      <section className="mt-8">
        <h2 className="text-[13px] font-semibold">Nội dung</h2>
        <p className="mt-2 border-l-2 border-amber-600 bg-amber-50 px-3 py-2 text-[12px] leading-5 text-amber-900">
          Nội dung thông báo có thể chứa mã OTP hoặc dữ liệu nhạy cảm. Chỉ chia
          sẻ cho người có quyền quản trị.
        </p>
        <pre className="mt-3 overflow-auto whitespace-pre-wrap border border-rule bg-surface p-4 font-sans text-[13px] leading-6">
          {notification.text}
        </pre>
      </section>
    </WorkspacePage>
  );
}

export default function NotificationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <NotificationDetailView params={params} searchParams={searchParams} />
    </Suspense>
  );
}
