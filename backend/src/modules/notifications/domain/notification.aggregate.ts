import { Id } from '../../../shared/domain/value-objects/id.value-object';
import { NotificationType } from './enums/notification-type.enum';

export type CreateNotificationProps = {
  type: NotificationType;
  to: string;
  subject: string;
  text: string;
};

export type FromPersistentNotificationProps = {
  id: string;
  type: NotificationType;
  to: string;
  subject: string;
  text: string;
  createdAt: Date;
};

export class Notification {
  private constructor(
    private readonly id: Id,
    private readonly type: NotificationType,
    private to: string,
    private subject: string,
    private text: string,
    private readonly createdAt: Date,
  ) {}

  public static create(props: CreateNotificationProps): Notification {
    const now = new Date();

    return new Notification(
      Id.generateV7(),
      props.type,
      props.to,
      props.subject,
      props.text,
      now,
    );
  }

  public static fromPersistent(
    props: FromPersistentNotificationProps,
  ): Notification {
    return new Notification(
      Id.create(props.id),
      props.type,
      props.to,
      props.subject,
      props.text,
      props.createdAt,
    );
  }

  public getId(): string {
    return this.id.toString();
  }

  public getType(): NotificationType {
    return this.type;
  }

  public getTo(): string {
    return this.to;
  }

  public getSubject(): string {
    return this.subject;
  }

  public getText(): string {
    return this.text;
  }

  public getCreatedAt(): Date {
    return this.createdAt;
  }
}
