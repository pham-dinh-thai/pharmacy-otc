export type NotificationType = 'email' | 'sms';

export type Notification = {
  id: string;
  type: NotificationType;
  to: string;
  subject: string;
  text: string;
  createdAt: string;
};

export type NotificationPage = {
  items: Notification[];
  total: number;
  page: number;
  limit: number;
};

export const NOTIFICATION_TYPE_OPTIONS: readonly {
  value: '' | NotificationType;
  label: string;
}[] = [
  { value: '', label: 'Tất cả' },
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
];

export function notificationTypeLabel(value: NotificationType): string {
  return (
    NOTIFICATION_TYPE_OPTIONS.find((item) => item.value === value)?.label ??
    value
  );
}

export function formatNotificationTimestamp(
  value: string | null | undefined,
): string {
  if (!value) return '—';

  return new Date(value).toLocaleString('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function notificationPreview(text: string, maxLength = 110): string {
  // Nội dung OTP có thể nằm trong email; che mã 6 số trên danh sách.
  const singleLine = text
    .replace(/\b\d{6}\b/g, '••••••')
    .replace(/\s+/g, ' ')
    .trim();

  return singleLine.length > maxLength
    ? `${singleLine.slice(0, maxLength)}…`
    : singleLine;
}
