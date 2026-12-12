'use client';

import { usePathname } from 'next/navigation';
import { GROUPS } from './navigation';

const PAGES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/my-desk': 'My Desk',
  '/personal': 'Personal Tasks',
  '/tasks': 'Tasks & Priorities',
  '/support/tickets': 'Support Requests',
  '/support/metrics': 'Support Report',
  '/customers': 'Clients',
  '/products': 'Products',
  '/leads': 'Leads',
  '/contracts': 'Contracts',
  '/opportunities': 'Opportunities',
  '/spaces': 'Projects',
  '/time': 'My timesheet',
  '/time/all': 'Team Timesheets',
  '/time/report': 'Time report',
  '/time/activity': 'Team Overview · Activity',
  '/team/overview': 'Team Overview',
  '/profile': 'My Profile',
  '/payroll': 'Payroll',
  '/requests': 'My Requests',
  '/approvals': 'Approvals',
  '/menu-order': 'Menu order',
  '/security/users': 'Workspace Settings · Members & Access',
  '/security/audit': 'Audit History',
  '/setup/tutorials': 'Workspace Settings · Tutorials',
  '/setup': 'Workspace Settings',
  '/setup/members': 'Workspace Settings · Members & Access',
  '/setup/client-accounts': 'Workspace Settings · Client Portal Accounts',
  '/setup/queues': 'Workspace Settings · Queues',
  '/setup/email': 'Workspace Settings · Email',
  '/setup/whats-new': 'Workspace Settings · What’s New Management',
  '/setup/pipeline': 'Workspace Settings · Pipeline',
  '/setup/whatsapp': 'Workspace Settings · WhatsApp',
  '/setup/canned-replies': 'Workspace Settings · Saved replies',
  '/setup/tenant': 'Workspace Settings · Workspace Settings',
  '/setup/fields': 'Workspace Settings · Custom fields',
  '/setup/tenants': 'Workspace Settings · Workspaces',
};
/*
 * Pages that already show their own visible title naming the page, so the context line would
 * only repeat it. Page identity is still met by that title.
 */
const OWN_TITLE = new Set(['/my-desk']);

const RECORDS: Record<string, string> = {
  tasks: 'Task',
  customers: 'Client',
  products: 'Product',
  leads: 'Lead',
  contracts: 'Contract',
  opportunities: 'Opportunity',
  spaces: 'Project',
};

/** Always-visible page context, independent of record titles and collapsed/mobile navigation. */
export function ModuleContext() {
  const pathname = usePathname();
  if (OWN_TITLE.has(pathname)) return null;
  const segments = pathname.split('/').filter(Boolean);
  const label =
    GROUPS.flatMap((group) => group.items).find((item) => item.href === pathname)?.label ??
    PAGES[pathname] ??
    (segments[0] === 'support' && segments[1] === 'tickets'
      ? 'Support Request'
      : (RECORDS[segments[0]] ?? PAGES[`/${segments[0]}`]));
  if (!label) return null;
  return (
    <p
      aria-label="Current module"
      className="mb-2 text-xs font-semibold tracking-wide text-[var(--color-ink-muted)]"
    >
      {label}
    </p>
  );
}
