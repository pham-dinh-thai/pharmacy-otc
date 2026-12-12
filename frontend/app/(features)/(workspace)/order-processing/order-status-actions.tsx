'use client';

import { useState } from 'react';
import type { OrderTransition } from '@/lib/orders';
import { updateOrderStatus } from './actions';

/** Nút đổi trạng thái; bước nguy hiểm (huỷ đơn) cần bấm xác nhận lần hai. */
export function OrderStatusActions({
  orderId,
  returnTo,
  transitions,
}: {
  orderId: string;
  returnTo: string;
  transitions: readonly OrderTransition[];
}) {
  const [confirming, setConfirming] = useState<string | null>(null);

  if (transitions.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {transitions.map((transition) => {
        if (transition.tone === 'danger' && confirming === transition.status) {
          return (
            <div
              key={transition.status}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-[12px] text-muted">
                {transition.label}? Tồn kho sẽ được hoàn lại.
              </span>
              <form action={updateOrderStatus}>
                <input type="hidden" name="orderId" value={orderId} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <input
                  type="hidden"
                  name="status"
                  value={transition.status}
                />
                <button
                  type="submit"
                  title={transition.hint}
                  className="border border-red-600 bg-red-600 px-4 py-2.5 text-[13px] font-semibold text-paper transition-colors hover:bg-red-700"
                >
                  Xác nhận huỷ
                </button>
              </form>
              <button
                type="button"
                onClick={() => setConfirming(null)}
                className="text-[12px] text-muted underline decoration-rule underline-offset-4 hover:text-accent"
              >
                Giữ đơn
              </button>
            </div>
          );
        }

        if (transition.tone === 'danger') {
          return (
            <button
              key={transition.status}
              type="button"
              onClick={() => setConfirming(transition.status)}
              title={transition.hint}
              className="border border-rule px-4 py-2.5 text-[13px] font-medium text-muted transition-colors hover:border-red-600 hover:text-red-700"
            >
              {transition.label}
            </button>
          );
        }

        return (
          <form key={transition.status} action={updateOrderStatus}>
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="status" value={transition.status} />
            <button
              type="submit"
              title={transition.hint}
              className="bg-accent px-4 py-2.5 text-[13px] font-semibold text-paper transition-colors hover:bg-ink"
            >
              {transition.label}
            </button>
          </form>
        );
      })}
    </div>
  );
}
