export type CustomerPhoneReadModel = {
  id: string;
  phone: string;
  isPrimary: boolean;
};

export type CustomerAddressReadModel = {
  id: string;
  address: string;
  isDefault: boolean;
};

export type MyContactsReadModel = {
  phones: CustomerPhoneReadModel[];
  addresses: CustomerAddressReadModel[];
};
