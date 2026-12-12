import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  CUSTOMERS_REPOSITORY,
  type ICustomersRepository,
} from '../../../domain/customers.repository';
import type { MyContactsReadModel } from '../my-contacts.read-model';
import { GetMyContactsQuery } from './get-my-contacts.query';

@QueryHandler(GetMyContactsQuery)
export class GetMyContactsHandler implements IQueryHandler<
  GetMyContactsQuery,
  MyContactsReadModel
> {
  public constructor(
    @Inject(CUSTOMERS_REPOSITORY)
    private readonly customersRepository: ICustomersRepository,
  ) {}

  public async execute(
    query: GetMyContactsQuery,
  ): Promise<MyContactsReadModel> {
    const customer = await this.customersRepository.findByUserId(query.userId);

    if (!customer) return { phones: [], addresses: [] };

    return {
      phones: customer.getPhones().map((phone) => ({
        id: phone.getId(),
        phone: phone.getPhone(),
        isPrimary: phone.getIsPrimary(),
      })),
      addresses: customer.getAddresses().map((address) => ({
        id: address.getId(),
        address: address.getAddress(),
        isDefault: address.getIsDefault(),
      })),
    };
  }
}
