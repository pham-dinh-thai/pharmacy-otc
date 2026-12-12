'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReportTab } from '@/lib/reports';

export function ReportTabs({ tabs }: { tabs: ReportTab[] }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Loại báo cáo"
      className="mt-5 flex gap-1 overflow-x-auto border-b border-rule"
    >
      {tabs.map((tab) => {
        const active = pathname === tab.href;

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors ${
              active
                ? 'border-accent text-accent'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
