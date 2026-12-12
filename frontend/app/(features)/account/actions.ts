'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { fetchCurrentUser } from '@/lib/account';
import { authFetch } from '@/lib/auth';

type ContactsErrorCode = 'missing' | 'invalid' | 'notfound' | 'server';

const MAX_PHONE_LENGTH = 30;
const MAX_ADDRESS_LENGTH = 500;

function trimmed(value: FormDataEntryValue | null): string {
  return String(value ?? '').trim();
}

function indexes(values: FormDataEntryValue[]): Set<number> {
  return new Set(values.map((value) => Number(value)));
}

function contactsPayload(formData: FormData) {
  const primaryIndexes = indexes(formData.getAll('phonePrimary'));
  const defaultIndexes = indexes(formData.getAll('addressDefault'));

  const phones = formData
    .getAll('phone')
    .flatMap((value, index) => {
      const phone = trimmed(value);

      return phone ? [{ phone, isPrimary: primaryIndexes.has(index) }] : [];
    });

  const addresses = formData
    .getAll('address')
    .flatMap((value, index) => {
      const address = trimmed(value);

      return address ? [{ address, isDefault: defaultIndexes.has(index) }] : [];
    });

  return { phones, addresses };
}

type Payload = ReturnType<typeof contactsPayload>;

function validatePayload(payload: Payload): 'ok' | 'missing' | 'invalid' {
  if (!payload.phones.length || !payload.addresses.length) return 'missing';

  if (payload.phones.some((item) => item.phone.length > MAX_PHONE_LENGTH)) {
    return 'invalid';
  }

  if (
    payload.addresses.some((item) => item.address.length > MAX_ADDRESS_LENGTH)
  ) {
    return 'invalid';
  }

  return 'ok';
}

function errorForStatus(status: number): ContactsErrorCode {
  if (status === 400 || status === 422) return 'invalid';
  if (status === 404) return 'notfound';

  return 'server';
}

export async function replaceContactsAction(formData: FormData): Promise<void> {
  // Server Action là entry point công khai: phải tự kiểm tra auth, không chỉ
  // dựa vào việc form chỉ được render cho user đã đăng nhập.
  const user = await fetchCurrentUser();
  if (!user) redirect('/login?next=%2Faccount');

  const payload = contactsPayload(formData);
  const validation = validatePayload(payload);

  if (validation !== 'ok') {
    redirect(`/account?error=${validation}`);
  }

  let response: Response;
  try {
    response = await authFetch('/customers/me/contacts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    redirect('/account?error=server');
  }

  if (response.status === 401) redirect('/login?next=%2Faccount');
  if (!response.ok) redirect(`/account?error=${errorForStatus(response.status)}`);

  revalidatePath('/account');
  revalidatePath('/checkout');
  redirect('/account?updated=contacts');
}
