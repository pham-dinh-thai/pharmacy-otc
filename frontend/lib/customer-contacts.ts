import { cache } from 'react';
import { authFetch } from './auth';

export type CustomerContactPhone = {
  id: string;
  phone: string;
  isPrimary: boolean;
};

export type CustomerContactAddress = {
  id: string;
  address: string;
  isDefault: boolean;
};

export type CustomerContacts = {
  phones: CustomerContactPhone[];
  addresses: CustomerContactAddress[];
};

const EMPTY_CONTACTS: CustomerContacts = { phones: [], addresses: [] };

/** Sổ số điện thoại/địa chỉ giao hàng của chính user đang đăng nhập. */
export const fetchMyContacts = cache(async (): Promise<CustomerContacts> => {
  try {
    const response = await authFetch('/customers/me/contacts');
    if (!response.ok) return EMPTY_CONTACTS;

    return (await response.json()) as CustomerContacts;
  } catch {
    return EMPTY_CONTACTS;
  }
});
