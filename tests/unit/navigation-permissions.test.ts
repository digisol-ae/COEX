import { describe, expect, it } from 'vitest';
import { permissionsFor } from '@coex/shared/core/permissions';
import {
  GROUPS,
  REPORTS,
  navigationItemAllowed,
  visibleGroups,
  primaryNavigationGroup,
} from '@/components/navigation/navigation';
import { railItems } from '@/components/navigation/rail-items';

describe('leadership navigation respects existing capabilities', () => {
  it('gives managers a read-only directory without access administration or payroll', () => {
    const permissions = [...permissionsFor({ role: 'manager' })];
    const groups = visibleGroups(permissions, 'manager');
    const hrefs = groups.flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).toContain('/team');
    expect(hrefs).not.toContain('/security/users');
    expect(hrefs).not.toContain('/payroll');
    expect(hrefs).not.toContain('/website-manager');
    expect(railItems(groups).some((item) => item.group === 'website')).toBe(false);
  });
  it('keeps account administration in Setup and requires an administrator role even with a permission grant', () => {
    const accountRoutes = ['/setup/members', '/setup/client-accounts'];
    expect(
      GROUPS.find((group) => group.id === 'administration')!.items.some(
        (item) => accountRoutes.includes(item.href) || item.href === '/security/users',
      ),
    ).toBe(false);
    for (const role of ['manager', 'agent', 'senior', 'client_contact']) {
      const routes = visibleGroups(['user.manage'], role).flatMap((group) =>
        group.items.map((item) => item.href),
      );
      expect(routes).not.toContain('/setup/members');
      expect(routes).not.toContain('/setup/client-accounts');
    }
    for (const role of ['tenant_admin', 'platform_admin']) {
      const setup = visibleGroups(['user.manage'], role).find((group) => group.id === 'setup')!;
      expect(setup.items.map((item) => item.href)).toEqual(accountRoutes);
      expect(primaryNavigationGroup('/setup/members')).toBe('setup');
      expect(primaryNavigationGroup('/security/users')).toBe('setup');
    }
  });
  it('separates the Approvals inbox and shows Team Overview only with reporting access or team leadership', () => {
    const team = GROUPS.find((group) => group.id === 'administration')!;
    expect(team.items.map((item) => item.href)).toEqual(['/team/overview', '/teams', '/team']);
    expect(
      visibleGroups(['task.read.own'], 'agent').find((group) => group.id === 'approvals')?.items[0]
        .href,
    ).toBe('/approvals');
    expect(
      visibleGroups(['task.read.own'], 'agent')
        .flatMap((group) => group.items)
        .some((item) => item.href === '/team/overview'),
    ).toBe(false);
    expect(
      visibleGroups(['task.read.own'], 'agent', true)
        .flatMap((group) => group.items)
        .some((item) => item.href === '/team/overview'),
    ).toBe(true);
    expect(primaryNavigationGroup('/approvals')).toBe('approvals');
    expect(primaryNavigationGroup('/time/activity')).toBe('administration');
  });
  it('keeps directory, audit and report links out of ordinary members’ navigation', () => {
    const permissions = [...permissionsFor({ role: 'agent' })];
    const groups = visibleGroups(permissions, 'agent');
    const hrefs = groups.flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).not.toContain('/team');
    expect(hrefs).not.toContain('/reports');
    expect(hrefs).not.toContain('/security/audit');
    expect(hrefs).not.toContain('/requests');
    expect(hrefs).toContain('/approvals');
    expect(railItems(groups).some((item) => item.group === 'reports')).toBe(false);
  });
  it('shows the report launcher for any single report capability but filters each report independently', () => {
    const launcher = GROUPS.find((group) => group.id === 'reports')!.items[0];
    expect(navigationItemAllowed(launcher, [])).toBe(false);
    for (const permission of [
      'timesheet.read.all',
      'ticket.read.all',
      'payroll.read.all',
    ] as const) {
      expect(navigationItemAllowed(launcher, [permission])).toBe(true);
      expect(
        REPORTS.filter((item) => navigationItemAllowed(item, [permission])).every(
          (item) => item.permission === permission,
        ),
      ).toBe(true);
    }
    expect(navigationItemAllowed(launcher, ['payroll.read.own'])).toBe(false);
  });
  it('keeps audit accessible to audit-only readers without offering an inaccessible setup launcher', () => {
    const groups = visibleGroups(['audit.read']);
    expect(railItems(groups).find((item) => item.group === 'setup')?.href).toBe('/security/audit');
  });
  it('retains the combined support-management guard for queues and WhatsApp', () => {
    for (const href of ['/setup/queues', '/setup/whatsapp']) {
      const item = GROUPS.flatMap((group) => group.items).find((item) => item.href === href)!;
      expect(navigationItemAllowed(item, ['tenant.manage'])).toBe(false);
      expect(navigationItemAllowed(item, ['tenant.manage', 'ticket.manage'])).toBe(true);
    }
  });
});
