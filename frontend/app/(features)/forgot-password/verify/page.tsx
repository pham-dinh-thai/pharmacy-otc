import Link from 'next/link';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthField } from '@/components/auth/AuthField';
import { handleRequestReset, handleVerifyReset } from '../actions';

const ERROR_MESSAGES: Record<string, string> = {
  missing: 'Nhập đầy đủ mã OTP và mật khẩu mới.',
  otp: 'Mã OTP không đúng hoặc đã hết hạn. Kiểm tra lại hoặc gửi lại mã.',
  short: 'Mật khẩu mới cần ít nhất 8 ký tự.',
  weak: 'Mật khẩu mới cần có ít nhất 1 chữ cái và 1 chữ số.',
  mismatch: 'Mật khẩu mới nhập lại không khớp.',
  invalid: 'Yêu cầu không hợp lệ. Kiểm tra lại mã OTP và mật khẩu.',
  unknown: 'Không gửi được mã tới email này. Kiểm tra email đã đăng ký chưa.',
  rate: 'Bạn thử quá nhiều lần. Chờ một phút rồi thử lại.',
  server: 'Không đặt lại được mật khẩu. Kiểm tra kết nối rồi thử lại.',
};

async function VerifyContent({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; error?: string }>;
}) {
  const { email, error } = await searchParams;
  const address = (email ?? '').trim();

  if (!address) {
    return (
      <div className="text-[13px] leading-6">
        <p className="border-l-2 border-red-600 bg-red-50 px-3 py-2 text-red-700">
          Thiếu email cần đặt lại mật khẩu.
        </p>
        <p className="mt-4 text-muted">
          <Link
            href="/forgot-password"
            className="font-medium text-accent underline decoration-rule underline-offset-4"
          >
            Nhập lại email để nhận mã OTP
          </Link>
        </p>
      </div>
    );
  }

  const message = error ? ERROR_MESSAGES[error] : undefined;

  return (
    <>
      {message ? (
        <p
          role="alert"
          className="mb-5 border-l-2 border-red-600 bg-red-50 px-3 py-2 text-[13px] leading-5 text-red-700"
        >
          {message}
        </p>
      ) : null}

      <p className="mb-5 text-[13px] leading-5 text-muted">
        Mã OTP đã gửi tới{' '}
        <span className="font-medium text-ink">{address}</span>. Mã gồm 6 chữ
        số và hết hạn sau 5 phút.
      </p>

      <form action={handleVerifyReset} className="space-y-5">
        <input type="hidden" name="email" value={address} />

        <AuthField
          label="Mã OTP"
          name="otp"
          type="text"
          autoComplete="one-time-code"
          placeholder="123456"
          inputMode="numeric"
          pattern="[0-9]{6}"
          minLength={6}
          maxLength={6}
          required
        />

        <AuthField
          label="Mật khẩu mới"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Ít nhất 8 ký tự, có chữ và số"
          minLength={8}
          maxLength={128}
          required
        />

        <AuthField
          label="Nhập lại mật khẩu mới"
          name="newPasswordConfirmation"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
        />

        <button
          type="submit"
          className="w-full bg-accent py-3 text-[13px] font-semibold text-paper transition-colors hover:bg-ink"
        >
          Đặt mật khẩu mới
        </button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-[13px] text-muted">
        <form action={handleRequestReset}>
          <input type="hidden" name="email" value={address} />
          <input type="hidden" name="step" value="verify" />
          <button
            type="submit"
            className="underline decoration-rule underline-offset-4 hover:text-accent"
          >
            Gửi lại mã
          </button>
        </form>

        <Link
          href={`/forgot-password?email=${encodeURIComponent(address)}`}
          className="underline decoration-rule underline-offset-4 hover:text-accent"
        >
          Đổi email khác
        </Link>
      </div>
    </>
  );
}

export default function VerifyResetPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; error?: string }>;
}) {
  return (
    <AuthShell
      title="Nhập mã OTP"
      intro="Xác nhận mã đã gửi qua email, sau đó đặt mật khẩu mới cho tài khoản."
    >
      <Suspense fallback={null}>
        <VerifyContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
