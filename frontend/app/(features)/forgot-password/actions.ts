'use server';

import { redirect } from 'next/navigation';
import { BACKEND_URL } from '@/lib/session';

const REQUEST_PATH = '/forgot-password';
const VERIFY_PATH = '/forgot-password/verify';

function trimmed(value: FormDataEntryValue | null): string {
  return String(value ?? '').trim();
}

function requestHref(email: string, error?: string): string {
  const params = new URLSearchParams();

  if (email) params.set('email', email);
  if (error) params.set('error', error);

  const query = params.toString();

  return query ? `${REQUEST_PATH}?${query}` : REQUEST_PATH;
}

function verifyHref(email: string, error?: string): string {
  const params = new URLSearchParams();

  if (email) params.set('email', email);
  if (error) params.set('error', error);

  const query = params.toString();

  return query ? `${VERIFY_PATH}?${query}` : VERIFY_PATH;
}

/** Đọc `code` trong envelope lỗi của backend để phân biệt OTP sai/mật khẩu yếu. */
async function readErrorCode(res: Response): Promise<string | null> {
  try {
    const body = (await res.json()) as { code?: string };

    return body.code ?? null;
  } catch {
    return null;
  }
}

/**
 * Bước 1: gửi OTP tới email. Dùng chung cho form ban đầu và nút "Gửi lại mã"
 * ở bước 2 (`step=verify` để quay lại đúng trang khi lỗi).
 */
export async function handleRequestReset(formData: FormData): Promise<void> {
  const email = trimmed(formData.get('email'));
  const step = trimmed(formData.get('step'));
  const back = step === 'verify' ? VERIFY_PATH : REQUEST_PATH;

  if (!email) {
    redirect(requestHref('', 'missing'));
  }

  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/authentication/password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
      cache: 'no-store',
    });
  } catch {
    redirect(back === VERIFY_PATH ? verifyHref(email, 'server') : requestHref(email, 'server'));
  }

  if (res.ok) {
    redirect(verifyHref(email));
  }

  const code = await readErrorCode(res);

  if (res.status === 429) {
    redirect(back === VERIFY_PATH ? verifyHref(email, 'rate') : requestHref(email, 'rate'));
  }
  if (res.status === 400) {
    redirect(back === VERIFY_PATH ? verifyHref(email, 'invalid') : requestHref(email, 'invalid'));
  }
  if (res.status === 422 && code === 'CAN_NOT_SEND_NOTIFICATION') {
    redirect(back === VERIFY_PATH ? verifyHref(email, 'unknown') : requestHref(email, 'unknown'));
  }

  redirect(back === VERIFY_PATH ? verifyHref(email, 'server') : requestHref(email, 'server'));
}

/** Bước 2: đối chiếu OTP và đặt mật khẩu mới. */
export async function handleVerifyReset(formData: FormData): Promise<void> {
  const email = trimmed(formData.get('email'));
  const otp = trimmed(formData.get('otp'));
  const newPassword = String(formData.get('newPassword') ?? '');
  const newPasswordConfirmation = String(
    formData.get('newPasswordConfirmation') ?? '',
  );

  if (!email) {
    redirect(REQUEST_PATH);
  }
  if (!otp || !newPassword || !newPasswordConfirmation) {
    redirect(verifyHref(email, 'missing'));
  }
  if (!/^\d{6}$/.test(otp)) {
    redirect(verifyHref(email, 'otp'));
  }
  if (newPassword.length < 8) {
    redirect(verifyHref(email, 'short'));
  }
  if (newPassword !== newPasswordConfirmation) {
    redirect(verifyHref(email, 'mismatch'));
  }
  // Khớp quy tắc Password value object: ít nhất 1 chữ cái và 1 chữ số.
  if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    redirect(verifyHref(email, 'weak'));
  }

  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/authentication/password/reset/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        otp: Number(otp),
        newPassword,
        newPasswordConfirmation,
      }),
      cache: 'no-store',
    });
  } catch {
    redirect(verifyHref(email, 'server'));
  }

  if (res.ok) {
    // Trang đăng nhập đã có sẵn thông báo `passwordChanged`.
    redirect('/login?passwordChanged=1');
  }

  if (res.status === 429) redirect(verifyHref(email, 'rate'));
  if (res.status === 409) redirect(verifyHref(email, 'mismatch'));

  const code = await readErrorCode(res);

  if (code === 'OTP_INVALID') {
    redirect(verifyHref(email, 'otp'));
  }
  if (code === 'INVALID_PASSWORD') {
    redirect(verifyHref(email, 'weak'));
  }

  redirect(verifyHref(email, 'invalid'));
}
