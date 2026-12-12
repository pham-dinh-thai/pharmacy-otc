import Link from 'next/link';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthField } from '@/components/auth/AuthField';
import { handleRequestReset } from './actions';

const ERROR_MESSAGES: Record<string, string> = {
  missing: 'Nhập email đã đăng ký để nhận mã OTP.',
  invalid: 'Email không hợp lệ. Kiểm tra lại rồi thử lại.',
  unknown:
    'Không gửi được mã tới email này. Kiểm tra email đã đăng ký chưa.',
  rate: 'Bạn yêu cầu quá nhiều lần. Chờ một phút rồi thử lại.',
  server: 'Không gửi được mã OTP. Kiểm tra kết nối rồi thử lại.',
};

async function RequestMessage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = error ? ERROR_MESSAGES[error] : undefined;

  if (!message) return null;

  return (
    <p
      role="alert"
      className="mb-5 border-l-2 border-red-600 bg-red-50 px-3 py-2 text-[13px] leading-5 text-red-700"
    >
      {message}
    </p>
  );
}

async function EmailField({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;

  return (
    <AuthField
      label="Email"
      name="email"
      type="email"
      autoComplete="email"
      placeholder="ban@example.com"
      required
      defaultValue={email}
    />
  );
}

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; email?: string }>;
}) {
  return (
    <AuthShell
      title="Quên mật khẩu"
      intro="Nhập email đã đăng ký. Chúng tôi sẽ gửi mã OTP 6 số, hiệu lực trong 5 phút."
    >
      <Suspense fallback={null}>
        <RequestMessage searchParams={searchParams} />
      </Suspense>

      <form action={handleRequestReset} className="space-y-5">
        <Suspense fallback={null}>
          <EmailField searchParams={searchParams} />
        </Suspense>

        <button
          type="submit"
          className="w-full bg-accent py-3 text-[13px] font-semibold text-paper transition-colors hover:bg-ink"
        >
          Gửi mã OTP
        </button>
      </form>

      <p className="mt-6 border-t border-rule pt-4 text-[13px] text-muted">
        Đã nhớ mật khẩu?{' '}
        <Link
          href="/login"
          className="underline decoration-rule underline-offset-4 hover:text-accent"
        >
          Đăng nhập
        </Link>
      </p>
    </AuthShell>
  );
}
