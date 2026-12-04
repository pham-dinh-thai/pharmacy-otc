import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class CanNotSendNotificationException extends DomainException {
  public constructor(to: string) {
    super(`Can not send notification to ${to}`, 'CAN_NOT_SEND_NOTIFICATION');
  }
}

export class NotificationNotFoundException extends DomainException {
  public constructor(id: string) {
    super(`Notification id ${id} not found`, 'NOTIFICATION_NOT_FOUND');
  }
}
