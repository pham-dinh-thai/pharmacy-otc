import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ValidateNested } from 'class-validator';
import {
  CustomerAddressRequest,
  CustomerPhoneRequest,
} from './customer-contact.request';

export class ReplaceMyContactsRequest {
  @Type(() => CustomerPhoneRequest)
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  phones!: CustomerPhoneRequest[];

  @Type(() => CustomerAddressRequest)
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  addresses!: CustomerAddressRequest[];
}
