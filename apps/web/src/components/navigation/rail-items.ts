import type { NavigationGroup } from './navigation';

export interface RailItem {
  href: string;
  label: string;
  icon:
    | 'home'
    | 'desk'
    | 'tasks'
    | 'spaces'
    | 'support'
    | 'time'
    | 'customers'
    | 'settings'
    | 'team'
    | 'payroll'
    | 'reports'
    | 'platform'
    | 'approvals';
  group?: string;
}

/** Build both rails from the already permission-filtered menu, including report capabilities. */
export function railItems(groups: NavigationGroup[]): RailItem[] {
  const items: RailItem[] = [{ href: '/dashboard', label: 'Overview', icon: 'home' }];
  const presentations: Record<string, Pick<RailItem, 'label' | 'icon'>> = {
    'my-work': { label: 'My Work', icon: 'desk' },
    administration: { label: 'Team', icon: 'team' },
    approvals: { label: 'Approvals', icon: 'approvals' },
    crm: { label: 'Clients', icon: 'customers' },
    support: { label: 'Support', icon: 'support' },
    time: { label: 'Time', icon: 'time' },
    payroll: { label: 'Payroll', icon: 'payroll' },
    reports: { label: 'Reports', icon: 'reports' },
    setup: { label: 'Settings', icon: 'settings' },
    website: { label: 'Platform', icon: 'platform' },
  };
  for (const group of groups) {
    if (group.id === 'tasks') {
      for (const item of group.items) {
        items.push({
          href: item.href,
          label: item.href === '/spaces' ? 'Projects' : 'Tasks',
          icon: item.href === '/spaces' ? 'spaces' : 'tasks',
          group: group.id,
        });
      }
      continue;
    }
    const presentation = presentations[group.id];
    if (!presentation || !group.items.length) continue;
    const href =
      group.id === 'setup' && group.items.some((item) => item.href.startsWith('/setup/'))
        ? '/setup'
        : group.items[0].href;
    items.push({ ...presentation, href, group: group.id });
  }
  return items;
}
