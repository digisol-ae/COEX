'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { payrollManagementLinks } from '@/modules/payroll/navigation';

export function PayrollNavigation({ canReadAll }: { canReadAll: boolean }) {
  const pathname = usePathname();
  const links = payrollManagementLinks(pathname, canReadAll);
  if (!links.length) return null;
  return (
    <nav
      aria-label="Payroll management"
      data-walkthrough="payroll-navigation"
      className="flex flex-wrap gap-2 border-b border-[var(--color-line)] pb-3"
    >
      {links.map(([path, label]) => {
        const href = `/payroll${path ? `/${path}` : ''}`;
        const active = pathname === href || (path !== '' && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={path}
            data-walkthrough={`payroll-nav-${path || 'overview'}`}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-surface-soft)] ${active ? 'bg-[var(--color-surface-soft)] font-semibold' : ''}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
