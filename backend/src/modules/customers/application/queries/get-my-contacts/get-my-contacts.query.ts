import { Query } from '@nestjs/cqrs';
import type { MyContactsReadModel } from '../my-contacts.read-model';

export class GetMyContactsQuery extends Query<MyContactsReadModel> {
  public constructor(public readonly userId: string) {
    super();
  }
}
