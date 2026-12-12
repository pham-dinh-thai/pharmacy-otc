import { Command } from '@nestjs/cqrs';
import type { ActorHeaders } from '../../../../../shared/types/actor-headers';
import type { CustomerAddressInput } from '../../../domain/value-objects/customer-address';
import type { CustomerPhoneInput } from '../../../domain/value-objects/customer-phone';

export class ReplaceMyContactsCommand extends Command<{ id: string }> {
  public constructor(
    public readonly userId: string,
    public readonly phones: CustomerPhoneInput[],
    public readonly addresses: CustomerAddressInput[],
    public readonly headers: ActorHeaders,
  ) {
    super();
  }
}
