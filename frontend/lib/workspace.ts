import type { WorkspaceNavGroup } from '@/components/layout/WorkspaceNav';
import { hasPermission, type CurrentUser } from './account';

/**
 * Menu của khu vực điều khiển. Mỗi mục chỉ hiện khi tài khoản có quyền tương
 * ứng; riêng quản trị vai trò chỉ dành cho Super Admin.
 */
export function workspaceNav(user: CurrentUser): WorkspaceNavGroup[] {
  const adminItems: WorkspaceNavGroup['items'] = [
    ...(user.isSuperAdmin || hasPermission(user, 'audit_logs:read')
      ? [
          {
            label: 'Nhật ký hoạt động',
            href: '/audit-logs',
            hint: 'Tra cứu thao tác nghiệp vụ theo người, đối tượng và thời gian.',
          },
        ]
      : []),
    ...(user.isSuperAdmin || hasPermission(user, 'notifications:read')
      ? [
          {
            label: 'Lịch sử thông báo',
            href: '/notifications',
            hint: 'Email/SMS đã gửi, người nhận và thời điểm gửi.',
          },
        ]
      : []),
    ...(user.isSuperAdmin || hasPermission(user, 'payments:read')
      ? [
          {
            label: 'Lịch sử thanh toán',
            href: '/payments',
            hint: 'Giao dịch thanh toán, cổng xử lý và trạng thái từ PSP.',
          },
        ]
      : []),
    ...(user.isSuperAdmin
      ? [
          {
            label: 'Vai trò & phân quyền',
            href: '/roles',
            hint: 'Tạo vai trò, gán quyền và đặt cờ Super Admin.',
          },
        ]
      : []),
  ];

  return [
    {
      label: 'Không gian làm việc',
      items: [
        {
          label: 'Tổng quan',
          href: '/dashboard',
          hint: 'Quyền và chức năng của tài khoản đang đăng nhập.',
        },
        ...(user.isSuperAdmin || hasPermission(user, 'orders:process')
          ? [
              {
                label: 'Xử lý đơn hàng',
                href: '/order-processing',
                hint: 'Xác nhận, giao hàng và hoàn tất đơn của khách.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'products:read')
          ? [
              {
                label: 'Sản phẩm',
                href: '/products',
                hint: 'Danh sách sản phẩm, đơn giá và tồn kho.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'categories:read')
          ? [
              {
                label: 'Danh mục',
                href: '/categories',
                hint: 'Nhóm sản phẩm và liên kết N-N với sản phẩm.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'suppliers:read')
          ? [
              {
                label: 'Nhà cung cấp',
                href: '/suppliers',
                hint: 'Danh sách nhà cung cấp và thông tin liên hệ.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'goods_receipts:read')
          ? [
              {
                label: 'Phiếu nhập',
                href: '/goods-receipts',
                hint: 'Lập phiếu, xác nhận lô hàng và huỷ phiếu nhập.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'expenses:read')
          ? [
              {
                label: 'Phiếu chi',
                href: '/expenses',
                hint: 'Lập phiếu, duyệt, chi tiền và huỷ chi phí.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'inventories:read')
          ? [
              {
                label: 'Tồn kho',
                href: '/inventories',
                hint: 'Xem tồn theo sản phẩm, xuất kho và kiểm kê theo lô.',
              },
              {
                label: 'Cảnh báo tồn kho',
                href: '/inventories/alerts',
                hint: 'Sản phẩm tồn thấp và các lô cận hạn hoặc đã hết hạn.',
              },
            ]
          : []),
        ...(user.isSuperAdmin ||
        hasPermission(user, 'reports:view_sales') ||
        hasPermission(user, 'reports:view_inventory')
          ? [
              {
                label: 'Báo cáo',
                href: '/reports',
                hint: 'Doanh thu, lợi nhuận gộp, giá trị tồn và hàng cận hạn.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'customers:read')
          ? [
              {
                label: 'Khách hàng',
                href: '/customers',
                hint: 'Hồ sơ khách hàng, số điện thoại và địa chỉ giao hàng.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'departments:read')
          ? [
              {
                label: 'Phòng ban',
                href: '/departments',
                hint: 'Danh sách phòng ban đang hoạt động và đã vô hiệu hoá.',
              },
            ]
          : []),
        ...(user.isSuperAdmin || hasPermission(user, 'employees:read')
          ? [
              {
                label: 'Nhân viên',
                href: '/employees',
                hint: 'Hồ sơ nhân viên, phòng ban và trạng thái làm việc.',
              },
            ]
          : []),
      ],
    },
    ...(adminItems.length > 0
      ? [
          {
            label: 'Quản trị',
            items: adminItems,
          },
        ]
      : []),
  ];
}

/** Bỏ mục tổng quan để dùng cho danh sách trên trang chủ khu vực. */
export function subItems(
  groups: WorkspaceNavGroup[],
  overviewHref: string,
): WorkspaceNavGroup['items'] {
  return groups
    .flatMap((group) => group.items)
    .filter((item) => item.href !== overviewHref);
}
