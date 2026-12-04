import { formatActorLabel } from './actors';

export type ActorType = 'user' | 'system';
export type AuditStatus = 'success' | 'failed' | 'timeout';
export type EntityType =
  | 'accounts'
  | 'users'
  | 'customers'
  | 'roles'
  | 'orders'
  | 'products'
  | 'categories'
  | 'suppliers'
  | 'goods_receipts'
  | 'inventories'
  | 'expenses'
  | 'employees'
  | 'departments'
  | 'checkouts';

export type AuditSnapshot = Record<string, unknown>;

export type AuditLogListItem = {
  id: string;
  occurredAt: string;
  actorId: string | null;
  actorType: ActorType;
  actorLabel: string | null;
  action: string;
  entityType: EntityType | null;
  entityId: string | null;
  status: AuditStatus;
  reason: string | null;
  errorCode: string | null;
  errorMessage: string | null;
};

export type AuditLogDetail = AuditLogListItem & {
  before: AuditSnapshot | null;
  after: AuditSnapshot | null;
  metadata: AuditSnapshot;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string | null;
};

export type AuditLogPage = {
  items: AuditLogListItem[];
  total: number;
  page: number;
  limit: number;
};

export const ACTOR_TYPE_OPTIONS: readonly {
  value: '' | ActorType;
  label: string;
}[] = [
  { value: '', label: 'Tất cả' },
  { value: 'user', label: 'Người dùng' },
  { value: 'system', label: 'Hệ thống' },
];

export const AUDIT_STATUS_OPTIONS: readonly {
  value: '' | AuditStatus;
  label: string;
}[] = [
  { value: '', label: 'Tất cả' },
  { value: 'success', label: 'Thành công' },
  { value: 'failed', label: 'Thất bại' },
  { value: 'timeout', label: 'Quá thời gian' },
];

export const ENTITY_TYPE_OPTIONS: readonly {
  value: '' | EntityType;
  label: string;
}[] = [
  { value: '', label: 'Tất cả' },
  { value: 'accounts', label: 'Tài khoản' },
  { value: 'users', label: 'Người dùng' },
  { value: 'customers', label: 'Khách hàng' },
  { value: 'roles', label: 'Vai trò' },
  { value: 'orders', label: 'Đơn hàng' },
  { value: 'products', label: 'Sản phẩm' },
  { value: 'categories', label: 'Danh mục' },
  { value: 'suppliers', label: 'Nhà cung cấp' },
  { value: 'goods_receipts', label: 'Phiếu nhập' },
  { value: 'inventories', label: 'Tồn kho' },
  { value: 'expenses', label: 'Phiếu chi' },
  { value: 'employees', label: 'Nhân viên' },
  { value: 'departments', label: 'Phòng ban' },
  { value: 'checkouts', label: 'Giỏ thanh toán' },
];

export function actorTypeLabel(value: ActorType): string {
  return ACTOR_TYPE_OPTIONS.find((item) => item.value === value)?.label ?? value;
}

export function auditStatusLabel(value: AuditStatus): string {
  return (
    AUDIT_STATUS_OPTIONS.find((item) => item.value === value)?.label ?? value
  );
}

export function entityTypeLabel(value: EntityType | null): string {
  if (!value) return '—';

  return (
    ENTITY_TYPE_OPTIONS.find((item) => item.value === value)?.label ?? value
  );
}

export function auditActorLabel(log: {
  actorId: string | null;
  actorLabel: string | null;
  actorType: ActorType;
}): string {
  if (log.actorLabel) return log.actorLabel;
  if (log.actorId) return formatActorLabel(log.actorId);

  return actorTypeLabel(log.actorType);
}

export function formatAuditTimestamp(value: string | null | undefined): string {
  if (!value) return '—';

  return new Date(value).toLocaleString('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'medium',
  });
}
