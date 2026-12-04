import { Migration } from '@mikro-orm/migrations';

/**
 * Seed các role mặc định trong docs/actors.md.
 *
 * Dùng UUID cố định để migration chạy lại nhiều lần vẫn idempotent và
 * `down()` chỉ xoá đúng các role do migration này tạo. Nếu DB đã có role
 * cùng tên (ví dụ do quản trị tạo trước đó) thì giữ nguyên role hiện có.
 */
const DEFAULT_ROLES = [
  {
    id: '8f1c2a10-4b5d-4e6f-8a90-1b2c3d4e5f60',
    name: 'Quản trị viên',
    permissions: [
      'accounts:manage',
      'users:manage',
      'roles:manage',
      'customers:manage',
      'products:manage',
      'categories:manage',
      'suppliers:manage',
      'orders:manage',
      'goods_receipts:manage',
      'inventories:manage',
      'expenses:manage',
      'employees:manage',
      'departments:manage',
      'audit_logs:read',
      'notifications:read',
      'payments:read',
      'reports:view_sales',
      'reports:view_inventory',
      'reports:export',
    ],
  },
  {
    id: '9a2d3b21-5c6e-4f70-9b01-2c3d4e5f6071',
    name: 'Dược sĩ',
    permissions: [
      'products:read',
      'customers:read',
      'orders:read',
      'orders:process',
      'audit_logs:read',
    ],
  },
  {
    id: 'a3b4c5d6-e7f8-4091-8a2b-3c4d5e6f7082',
    name: 'Nhân viên kho',
    permissions: [
      'products:read',
      'suppliers:read',
      'goods_receipts:manage',
      'inventories:read',
      'inventories:issue',
      'inventories:reconcile',
    ],
  },
  {
    id: 'b4c5d6e7-f809-41a2-9b3c-4d5e6f708193',
    name: 'Kế toán',
    permissions: [
      'expenses:manage',
      'reports:view_sales',
      'reports:view_inventory',
      'reports:export',
      'suppliers:read',
    ],
  },
  {
    id: 'c5d6e7f8-091a-42b3-8c4d-5e6f7081a2b4',
    name: 'Nhân viên bán hàng',
    permissions: [
      'products:read',
      'customers:read',
      'orders:read',
      'orders:process',
    ],
  },
] as const;

const ROLE_IDS = DEFAULT_ROLES.map((role) => `'${role.id}'`).join(', ');

export class Migration20261204000000_seed_default_roles extends Migration {
  override name = 'Migration20261204000000_seed_default_roles';

  override up(): void | Promise<void> {
    const values = DEFAULT_ROLES.map((role) => {
      const permissions = role.permissions
        .map((permission) => `'${permission}'`)
        .join(', ');
      const name = role.name.replace(/'/g, "''");

      return `('${role.id}', '${name}', array[${permissions}]::text[], false, 1, now(), now(), null)`;
    }).join(',\n        ');

    this.addSql(
      `insert into "roles" ("id", "name", "permissions", "is_super_admin", "version", "created_at", "updated_at", "deleted_at") values
        ${values}
      on conflict do nothing;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`delete from "roles" where "id" in (${ROLE_IDS});`);
  }
}
