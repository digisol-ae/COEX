'use client';
import { SettingsIcon } from '@/components/ui/settings-icon';

import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';
import { DeskIcon } from '@/components/ui/desk-icon';
import { usePathname, useSearchParams } from 'next/navigation';
import { clsx } from 'clsx';
import { isRailActive } from './rail-active';
import { SUPPORT_HREF, useLiveUnreadCount } from './unread-count';

/**
 * The icon rail: dark, narrow, and labelled.
 *
 * Labels under the icons rather than tooltips alone. An icon set nobody has seen before is a
 * guessing game, and a new joiner should not have to hover over six shapes to find their tasks.
 * They cost eleven pixels of height and remove the guessing entirely.
 */

import { railItems, type RailItem } from './rail-items';
import type { NavigationGroup } from './navigation';

/**
 * The rail's links, shared by the desktop rail and the phone drawer so the two cannot drift. The
 * caller supplies the surrounding column.
 */
export function RailLinks({
  permissions,
  counts,
  groups,
  onNavigate,
}: {
  permissions: string[];
  counts?: Partial<Record<string, number>>;
  /** Group ids in the person's order; Home stays first whatever it says. */
  groups: NavigationGroup[];
  /** The phone drawer closes itself when a link is followed. */
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const returnTo = `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ''}`;
  const supportCount = useLiveUnreadCount(
    counts?.[SUPPORT_HREF],
    permissions.includes('ticket.read.own'),
  );

  const visible = railItems(groups);

  return (
    <>
      {visible.map((item) => {
        const active = isRailActive(pathname, item.href, item.group);
        // The CRM icon carries the contracts that need renewing, since Contracts lives in that group.
        const renewals = item.group === 'crm' ? counts?.['/contracts'] : undefined;
        const count = item.href === SUPPORT_HREF ? supportCount : (renewals ?? counts?.[item.href]);

        return (
          <Link
            prefetch={false}
            key={item.href}
            href={
              item.href === '/setup'
                ? `/setup?${new URLSearchParams({ returnTo })}`
                : item.href === '/tasks'
                  ? '/tasks?mine=1'
                  : renewals
                    ? '/contracts?filter=due'
                    : item.href
            }
            onClick={onNavigate}
            title={
              item.href === '/tasks'
                ? `${count ?? 0} open task${count === 1 ? '' : 's'} assigned to you — click to view`
                : renewals
                  ? `${renewals} contract${renewals === 1 ? '' : 's'} expiring or ended — click to view`
                  : item.label
            }
            aria-current={active ? 'page' : undefined}
            className={clsx(
              // On a phone the icons are taller, so a thumb lands on one rather than its neighbour.
              'relative flex w-14 shrink-0 flex-col items-center gap-1 rounded-[10px] px-1 py-2 transition-colors max-md:py-3',
              active
                ? 'rail-glow'
                : 'text-[var(--color-rail-ink-muted)] hover:bg-[var(--color-rail-raised)]/60 hover:text-[var(--color-rail-ink)]',
            )}
          >
            <Icon name={item.icon} />
            <span className="text-center text-[10px] leading-tight">{item.label}</span>

            {count ? (
              <span className="absolute top-1 right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-brand-red)] px-1 text-[9px] font-medium text-white">
                {count > 99 ? '99+' : count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </>
  );
}

export function IconRail({
  permissions,
  counts,
  groups,
}: {
  permissions: string[];
  counts?: Partial<Record<string, number>>;
  groups: NavigationGroup[];
}) {
  return (
    <nav
      aria-label="Main"
      className="sticky top-0 hidden h-dvh w-16 shrink-0 flex-col items-center gap-0.5 overflow-y-auto bg-[image:var(--gradient-rail)] py-3 md:flex"
    >
      <Link
        prefetch={false}
        href="/dashboard"
        aria-label="Worktello home"
        className="mb-2 flex h-9 w-9 items-center justify-center rounded-[10px] text-sm font-bold text-white"
      >
        <BrandLogo mark className="h-9 w-9" />
      </Link>

      <RailLinks permissions={permissions} counts={counts} groups={groups} />
    </nav>
  );
}

function Icon({ name }: { name: RailItem['icon'] }) {
  if (name === 'settings') return <SettingsIcon />;
  if (name === 'desk') return <DeskIcon />;
  const paths: Partial<Record<RailItem['icon'], string>> = {
    approvals: 'M9 3h6v4H9zM9 5H5v16h14V5h-4M8 14l3 3 5-6',
    team: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    payroll: 'M3 5h18v14H3zM3 9h18M7 14h3M16 14h1',
    reports: 'M4 3v18h17M8 16v-5M13 16V7M18 16v-8',
    platform: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c-4 5-4 13 0 18 4-5 4-13 0-18Z',
  };
  if (paths[name])
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <path d={paths[name]} />
      </svg>
    );

  return (
    <span
      aria-hidden="true"
      className="inline-block h-[18px] w-[18px] shrink-0 bg-current"
      style={{
        maskImage: `url(/brand/${name}-icon.png)`,
        maskSize: 'contain',
        maskPosition: 'center',
        maskRepeat: 'no-repeat',
        WebkitMaskImage: `url(/brand/${name}-icon.png)`,
        WebkitMaskSize: 'contain',
        WebkitMaskPosition: 'center',
        WebkitMaskRepeat: 'no-repeat',
      }}
    />
  );
}
