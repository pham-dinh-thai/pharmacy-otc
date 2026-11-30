'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';

/**
 * Boundary cho mọi route. Ở production Next.js đã ẩn message của lỗi server,
 * ở đây cũng cố tình không hiển thị error.message để người dùng không thấy
 * chi tiết kỹ thuật (ví dụ lỗi "An unexpected response was received...").
 */
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // Chỉ ghi lại cho đội ngũ kỹ thuật, không render ra UI.
    console.error('[PharmaOTC] Unhandled UI error:', error);
  }, [error]);

  return (
    <AuthShell
      title="Có lỗi xảy ra"
      intro="Yêu cầu của bạn chưa hoàn tất. Vui lòng thử lại hoặc quay về trang chủ để tiếp tục."
    >
      <div className="border border-rule bg-paper p-6">
        <p className="text-[14px] leading-6 text-ink">
          Hiện chúng tôi chưa thể xử lý yêu cầu này. Chi tiết lỗi đã được ghi
          lại để kiểm tra.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={retry}
            className="bg-accent px-4 py-2.5 text-[13px] font-semibold text-paper transition-colors hover:bg-ink"
          >
            Thử lại
          </button>
          <Link
            href="/"
            className="border border-rule px-4 py-2.5 text-[13px] font-medium text-ink transition-colors hover:border-ink"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
