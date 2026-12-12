import type { Customer } from '../domain/customer.aggregate';

/** Ảnh chụp sổ liên hệ để ghi audit trước/sau thay đổi. */
export const customerContactsSnapshot = (customer: Customer) => ({
  phones: customer.getPhones().map((phone) => phone.getPhone()),
  addresses: customer.getAddresses().map((address) => address.getAddress()),
});
