import {
  Entity,
  Enum,
  PrimaryKey,
  Property,
} from '@mikro-orm/decorators/legacy';
import { NotificationType } from '../../domain/enums/notification-type.enum';

@Entity({ tableName: 'notifications' })
export class MikroNotification {
  @PrimaryKey({ type: 'uuid' })
  id!: string;

  @Enum(() => NotificationType)
  type!: NotificationType;

  @Property({ type: 'string', length: 255 })
  to!: string;

  @Property({ type: 'string', length: 255 })
  subject!: string;

  @Property({ type: 'text' })
  text!: string;

  @Property({
    fieldName: 'created_at',
    type: 'timestamptz',
    onCreate: () => new Date(),
  })
  createdAt = new Date();
}
