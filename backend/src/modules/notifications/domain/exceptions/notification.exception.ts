import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class CanNotSendNotificationException extends DomainException {
  public constructor(to: string) {
    super(`Can not send notification to ${to}`, 'CAN_NOT_SEND_NOTIFICATION');
  }
}
