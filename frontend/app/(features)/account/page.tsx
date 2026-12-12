import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  WorkspacePage,
  WorkspaceShell,
} from '@/components/layout/WorkspaceShell';
import { ContactEditor } from '@/components/customers/ContactEditor';
import { FormMessage } from '@/components/roles/FormMessage';
import { displayName, fetchCurrentUser } from '@/lib/account';
import { fetchMyContacts } from '@/lib/customer-contacts';
import { replaceContactsAction } from './actions';

const CELL_CLASS = 'bg-paper px-5 py-4';
const LABEL_CLASS =
  'text-[11px] font-semibold uppercase tracking-[0.16em] text-muted';
const VALUE_CLASS = 'mt-1 text-[14px]';

const MESSAGES: Record<string, string> = {
  missing:
    'Cần ít nhất một số điện thoại và một địa chỉ giao hàng hợp lệ.',
  invalid: 'Thông tin liên hệ không hợp lệ. Kiểm tra lại độ dài và nội dung.',
  notfound: 'Không tìm thấy hồ sơ khách hàng.',
  server: 'Không lưu được sổ địa chỉ. Vui lòng thử lại.',
};

type SearchParams = {
  error?: string;
  updated?: string;
};

async function AccountContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const user = await fetchCurrentUser();

  if (!user) redirect('/login?next=/account');

  const contacts = await fetchMyContacts();

  const message = params.error
    ? (MESSAGES[params.error] ?? MESSAGES.server)
    : params.updated === 'contacts'
      ? 'Đã lưu sổ địa chỉ giao hàng.'
      : undefined;

  return (
    <WorkspaceShell>
      <WorkspacePage
        eyebrow="Tài khoản"
        title={displayName(user)}
        intro="Thông tin đăng nhập, quyền và sổ địa chỉ giao hàng của bạn."
      >
        <dl className="grid max-w-[620px] grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2">
          <div className={CELL_CLASS}>
            <dt className={LABEL_CLASS}>Họ tên</dt>
            <dd className={VALUE_CLASS}>{displayName(user)}</dd>
          </div>

          <div className={CELL_CLASS}>
            <dt className={LABEL_CLASS}>Email</dt>
            <dd className={`${VALUE_CLASS} break-all`}>{user.email}</dd>
          </div>

          <div className={CELL_CLASS}>
            <dt className={LABEL_CLASS}>Vai trò</dt>
            <dd className={VALUE_CLASS}>
              {user.isSuperAdmin ? 'Super Admin' : 'Thành viên'}
            </dd>
          </div>

          <div className={CELL_CLASS}>
            <dt className={LABEL_CLASS}>Quyền</dt>
            <dd className={VALUE_CLASS}>
              {user.isSuperAdmin
                ? 'Toàn quyền'
                : `${user.permissions.length} quyền`}
            </dd>
          </div>
        </dl>

        <section className="mt-10 border-t border-rule pt-6">
          <h2 className="text-[15px] font-semibold">
            Sổ địa chỉ giao hàng
          </h2>
          <p className="mt-1 max-w-[620px] text-[13px] text-muted">
            Thêm, sửa hoặc xoá nhiều số điện thoại và địa chỉ. Số chính và địa
            chỉ mặc định được dùng sẵn khi thanh toán; vẫn có thể đổi riêng cho
            từng đơn.
          </p>

          <div className="mt-5 max-w-[720px]">
            <FormMessage
              message={message}
              tone={
                params.updated === 'contacts' && !params.error
                  ? 'success'
                  : 'error'
              }
            />
          </div>

          <form action={replaceContactsAction} className="mt-2 max-w-[720px]">
            <ContactEditor
              phones={contacts.phones}
              addresses={contacts.addresses}
            />

            <div className="mt-6">
              <button
                type="submit"
                className="border border-ink bg-ink px-5 py-2.5 text-[13px] font-semibold text-paper hover:bg-accent"
              >
                Lưu sổ địa chỉ
              </button>
            </div>
          </form>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/account/password"
            className="border border-ink px-4 py-2.5 text-[13px] font-semibold hover:bg-ink hover:text-paper"
          >
            Đổi mật khẩu
          </Link>

          <Link
            href="/dashboard"
            className="border border-rule px-4 py-2.5 text-[13px] font-medium hover:border-ink"
          >
            Không gian làm việc
          </Link>
        </div>
      </WorkspacePage>
    </WorkspaceShell>
  );
}

export default function AccountPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <AccountContent searchParams={searchParams} />
    </Suspense>
  );
}
