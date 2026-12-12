'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { fetchCurrentUser, hasPermission } from '@/lib/account';
import { authFetch } from '@/lib/auth';
import type { OrderStatus } from '@/lib/orders';

const LIST_PATH = '/order-processing';

/** Các trạng thái backend có strategy xử lý (khớp state machine ở domain). */
const ALLOWED_STATUSES: readonly OrderStatus[] = [
  'confirmed',
  'delivering',
  'completed',
  'cancelled',
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function withQuery(
  path: string,
  key: 'error' | 'updated',
  value: string,
): string {
  const url = new URL(path, 'http://localhost');

  url.searchParams.delete('error');
  url.searchParams.delete('updated');
  url.searchParams.set(key, value);

  return `${url.pathname}${url.search}`;
}

/** Chỉ cho quay lại trong khu vực xử lý đơn, tránh open redirect. */
function returnPath(value: FormDataEntryValue | null): string {
  const raw = String(value ?? '');

  try {
    const url = new URL(raw, 'http://localhost');

    if (url.pathname === LIST_PATH || url.pathname.startsWith(`${LIST_PATH}/`)) {
      return `${url.pathname}${url.search}`;
    }
  } catch {
    // Rơi xuống danh sách mặc định.
  }

  return LIST_PATH;
}

function trimmed(value: FormDataEntryValue | null): string {
  return String(value ?? '').trim();
}

async function requirePermission(permission: string, back: string): Promise<void> {
  const user = await fetchCurrentUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(back)}`);
  }

  if (!user.isSuperAdmin && !hasPermission(user, permission)) {
    redirect(withQuery(back, 'error', 'forbidden'));
  }
}

function redirectForStatus(res: Response, back: string): void {
  if (res.status === 401) {
    redirect(`/login?next=${encodeURIComponent(back)}`);
  }
  if (res.status === 403) {
    redirect(withQuery(back, 'error', 'forbidden'));
  }
  if (res.status === 404) {
    redirect(withQuery(back, 'error', 'notfound'));
  }
  if (res.status === 409) {
    redirect(withQuery(back, 'error', 'conflict'));
  }
  if (res.status === 400 || res.status === 422) {
    redirect(withQuery(back, 'error', 'invalid'));
  }
  if (!res.ok) {
    redirect(withQuery(back, 'error', 'server'));
  }
}

export async function updateOrderStatus(formData: FormData): Promise<void> {
  const id = trimmed(formData.get('orderId'));
  const rawStatus = trimmed(formData.get('status'));
  const back = returnPath(formData.get('returnTo'));

  await requirePermission('orders:process', back);

  if (!UUID_PATTERN.test(id)) {
    redirect(withQuery(back, 'error', 'missing'));
  }

  if (!ALLOWED_STATUSES.includes(rawStatus as OrderStatus)) {
    redirect(withQuery(back, 'error', 'invalid'));
  }

  let res: Response;
  try {
    res = await authFetch(`/admin/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: rawStatus }),
    });
  } catch {
    redirect(withQuery(back, 'error', 'server'));
  }

  redirectForStatus(res, back);

  revalidatePath(LIST_PATH);
  revalidatePath(`${LIST_PATH}/${id}`);

  redirect(withQuery(back, 'updated', rawStatus));
}
