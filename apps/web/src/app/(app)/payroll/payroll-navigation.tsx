'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { payrollManagementLinks, PAYROLL_SETUP_PATHS } from '@/modules/payroll/navigation';

export function PayrollNavigation({ canReadAll }: { canReadAll: boolean }) {
  const pathname = usePathname();
  const links = payrollManagementLinks(pathname, canReadAll);
  if (!links.length) return null;
  const setup = PAYROLL_SETUP_PATHS.includes(pathname.split('/')[2]);
  return (
    <nav
      aria-label="Payroll management"
      data-walkthrough="payroll-navigation"
      className="space-y-3 border-b border-[var(--color-line)] pb-3"
    >
      <div className="flex flex-wrap gap-2">
        {[
          [false, '/payroll', 'Monthly Payroll'],
          [true, '/payroll/salary-setup', 'Salary Setup'],
        ].map(([isSetup, href, label]) => (
          <Link
            key={String(href)}
            href={String(href)}
            aria-current={setup === isSetup ? 'location' : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${setup === isSetup ? 'bg-[var(--color-ink)] text-[var(--color-surface)]' : 'hover:bg-[var(--color-surface-soft)]'}`}
          >
            {String(label)}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {links
          .filter(
            ([path]) =>
              PAYROLL_SETUP_PATHS.includes(path) === setup &&
              (!setup || ['salary-setup', 'employees', 'structures', 'settings'].includes(path)),
          )
          .map(([path, label]) => {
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
      </div>
    </nav>
  );
}
