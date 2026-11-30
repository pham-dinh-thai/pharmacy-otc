'use client';

import { useEffect } from 'react';

/**
 * global-error thay thế luôn root layout, nên phải tự khai báo <html>/<body>
 * và dùng inline style (không có globals.css ở đây).
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error('[PharmaOTC] Unhandled root error:', error);
  }, [error]);

  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#faf9f6',
          color: '#1a1a1a',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <main style={{ maxWidth: 420, padding: 24, textAlign: 'center' }}>
          <h1 style={{ fontSize: 24, marginBottom: 12 }}>Có lỗi xảy ra</h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>
            Ứng dụng chưa thể tải. Vui lòng thử lại.
          </p>
          <button
            type="button"
            onClick={retry}
            style={{
              padding: '10px 18px',
              border: 0,
              background: '#1a1a1a',
              color: '#fff',
              cursor: 'pointer',
            }}
          >
            Thử lại
          </button>
        </main>
      </body>
    </html>
  );
}
