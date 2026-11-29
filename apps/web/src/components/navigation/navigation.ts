import type { Permission } from '@coex/shared/core/permissions';

/**
 * The shape of the product, expressed as menus.
 *
 * Groups are named after the part of the business they serve rather than after the module that
 * happens to implement them, because the people using COEX think in terms of their work. New
 * modules add a group here and nothing else: the sidebar, the permission filtering and the expand
 * state all follow from this one list.
 *
 * Products stays beside Clients & Sales. Team access management stays restricted, while the
 * read-only directory uses user.read. Audit history belongs to Workspace Settings. Stored group
 * ids remain stable so existing menu order preferences survive the new product terminology.
 */

export interface NavigationItem {
  href: string;
  label: string;
  permission?: Permission;
  platformOwnerOnly?: boolean;
  workspaceAdminOnly?: boolean;
  teamReportingOnly?: boolean;
  /** At least one report capability is required for the shared report launcher. */
  anyPermissions?: Permission[];
}

export interface NavigationGroup {
  id: string;
  label: string;
  items: NavigationItem[];
}

/** Overview is the shared starting point; persisted group ids remain stable across renames. */
export const HOME: NavigationItem = { href: '/dashboard', label: 'Overview' };
export const DESK: NavigationItem = {
  href: '/my-desk',
  label: 'My Work',
  permission: 'task.read.own',
};

/** Report links and their permissions are shared with the report landing page. */
export const REPORTS: NavigationItem[] = [
  { href: '/time/report', label: 'Time Report', permission: 'timesheet.read.all' },
  { href: '/support/metrics', label: 'Support Report', permission: 'ticket.read.all' },
  { href: '/payroll/reports', label: 'Payroll Reports', permission: 'payroll.read.all' },
  { href: '/time/activity', label: 'Team Activity', permission: 'timesheet.read.all' },
];

export const GROUPS: NavigationGroup[] = [
  {
    id: 'my-work',
    label: 'My Work',
    items: [
      { ...DESK, label: 'My Desk (Today & History)' },
      { href: '/personal', label: 'Personal Tasks', permission: 'task.read.own' },
    ],
  },
  {
    id: 'administration',
    label: 'Team',
    items: [
      { href: '/team/overview', label: 'Team Overview', teamReportingOnly: true },
      { href: '/teams', label: 'Teams', permission: 'tenant.read' },
      { href: '/team', label: 'Team Directory', permission: 'user.read' },
    ],
  },
  {
    id: 'approvals',
    label: 'Approvals',
    items: [
      {
        href: '/approvals',
        label: 'Approvals',
        anyPermissions: ['task.read.own', 'contract.read', 'payroll.manage', 'payroll.read.own'],
      },
    ],
  },
  {
    id: 'tasks',
    label: 'Projects',
    items: [
      { href: '/tasks', label: 'Tasks & Priorities', permission: 'task.read.own' },
      { href: '/spaces', label: 'Projects', permission: 'task.read.own' },
    ],
  },
  {
    id: 'crm',
    label: 'Clients & Sales',
    items: [
      { href: '/customers', label: 'Clients', permission: 'customer.read' },
      { href: '/leads', label: 'Leads', permission: 'lead.read' },
      { href: '/opportunities', label: 'Opportunities', permission: 'opportunity.read' },
      { href: '/products', label: 'Products', permission: 'products.read' },
      { href: '/contracts', label: 'Contracts', permission: 'contract.read' },
    ],
  },
  {
    id: 'support',
    label: 'Support',
    items: [
      { href: '/support/tickets', label: 'Support Requests', permission: 'ticket.read.own' },
      { href: '/support/resources', label: 'Client Resources', permission: 'resource.read' },
      { href: '/support/metrics', label: 'Support Report', permission: 'ticket.read.all' },
    ],
  },
  {
    id: 'time',
    label: 'Time',
    items: [
      { href: '/time', label: 'My Timesheet', permission: 'task.read.own' },
      { href: '/time/all', label: 'Team Timesheets', permission: 'timesheet.read.all' },
      { href: '/time/report', label: 'Time Report', permission: 'timesheet.read.all' },
    ],
  },
  {
    id: 'payroll',
    label: 'Payroll',
    items: [
      { href: '/payroll', label: 'Payroll Overview', permission: 'payroll.read.all' },
      { href: '/payroll/my-pay', label: 'My Pay', permission: 'payroll.read.own' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    items: [
      {
        href: '/reports',
        label: 'Reports Overview',
        anyPermissions: REPORTS.map((item) => item.permission!),
      },
    ],
  },
  {
    id: 'setup',
    label: 'Workspace Settings',
    items: [
      { href: '/setup/tenant', label: 'Workspace Settings', permission: 'tenant.manage' },
      {
        href: '/setup/members',
        label: 'Members & Access',
        permission: 'user.manage',
        workspaceAdminOnly: true,
      },
      {
        href: '/setup/client-accounts',
        label: 'Client Portal Accounts',
        permission: 'user.manage',
        workspaceAdminOnly: true,
      },
      { href: '/setup/queues', label: 'Support Queues', permission: 'tenant.manage' },
      { href: '/setup/email', label: 'Email Channels', permission: 'tenant.manage' },
      { href: '/setup/pipeline', label: 'Sales Pipeline', permission: 'pipeline.manage' },
      { href: '/setup/whatsapp', label: 'WhatsApp Integration', permission: 'tenant.manage' },
      { href: '/setup/canned-replies', label: 'Saved Replies', permission: 'ticket.manage' },
      { href: '/setup/fields', label: 'Custom Fields', permission: 'tenant.manage' },
      { href: '/setup/data-transfer', label: 'Import & Export', permission: 'tenant.manage' },
      { href: '/setup/tutorials', label: 'Tutorial Management', permission: 'tenant.manage' },
      { href: '/setup/whats-new', label: 'What’s New Management', permission: 'tenant.manage' },
      { href: '/approval-policies', label: 'Approval Policies', permission: 'payroll.settings' },
      { href: '/security/audit', label: 'Audit History', permission: 'audit.read' },
    ],
  },
  {
    id: 'website',
    label: 'Platform Administration',
    items: [
      { href: '/setup/tenants', label: 'Workspaces', permission: 'tenant.create' },
      { href: '/website-manager', label: 'Website Manager', platformOwnerOnly: true },
    ],
  },
];

/**
 * Groups in the person's own order (John, 26 Sep 2026: one agent wants Support first, another
 * CRM). Groups the order does not mention keep their standard place after the ones it does.
 */
export function orderGroups<T extends { id: string }>(groups: T[], order: string[]): T[] {
  // Security moved into workspace settings; retain the intent of saved menu orders.
  const normalizedOrder = [...new Set(order.map((id) => (id === 'security' ? 'setup' : id)))];
  const rank = (id: string) => {
    const index = normalizedOrder.indexOf(id);
    return index === -1 ? order.length + GROUPS.findIndex((group) => group.id === id) : index;
  };
  return [...groups].sort((a, b) => rank(a.id) - rank(b.id));
}

export function navigationItemAllowed(
  item: NavigationItem,
  permissions: Permission[],
  role?: string,
  leadership = false,
) {
  if (
    item.teamReportingOnly &&
    !leadership &&
    !permissions.some((permission) =>
      ['task.read.all', 'ticket.read.all', 'timesheet.read.all'].includes(permission),
    )
  )
    return false;
  if (item.workspaceAdminOnly && !['platform_admin', 'tenant_admin'].includes(role ?? ''))
    return false;
  if (item.platformOwnerOnly && role !== 'platform_admin') return false;
  if (item.permission && !permissions.includes(item.permission)) return false;
  if (
    item.anyPermissions &&
    !item.anyPermissions.some((permission) => permissions.includes(permission))
  )
    return false;
  if (
    ['/setup/queues', '/setup/whatsapp'].includes(item.href) &&
    !permissions.includes('ticket.manage')
  )
    return false;
  return true;
}

/** Groups the signed in person may actually open, with empty groups dropped entirely. */
export function visibleGroups(
  permissions: Permission[],
  role?: string,
  leadership = false,
): NavigationGroup[] {
  return GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => navigationItemAllowed(item, permissions, role, leadership)),
  })).filter((group) => group.items.length > 0);
}

/** Shortcuts keep their original destination active, rather than lighting several modules at once. */
export function primaryNavigationGroup(pathname: string): string | undefined {
  const routes: [string, string][] = [
    ['/time/activity', 'administration'],
    ['/time', 'time'],
    ['/my-cover', 'approvals'],
    ['/my-desk', 'my-work'],
    ['/personal', 'my-work'],
    ['/team', 'administration'],
    ['/teams', 'administration'],
    ['/requests', 'approvals'],
    ['/approvals', 'approvals'],
    ['/approval-policies', 'setup'],
    ['/security/users', 'setup'],
    ['/tasks', 'tasks'],
    ['/spaces', 'tasks'],
    ['/customers', 'crm'],
    ['/leads', 'crm'],
    ['/opportunities', 'crm'],
    ['/products', 'crm'],
    ['/contracts', 'crm'],
    ['/support', 'support'],
    ['/payroll/my-pay', 'payroll'],
    ['/payroll', 'payroll'],
    ['/reports', 'reports'],
    ['/setup/tenants', 'website'],
    ['/website-manager', 'website'],
    ['/setup', 'setup'],
    ['/security/audit', 'setup'],
  ];
  return routes.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1];
}
