'use client';

import Link from 'next/link';
import { GuidedWalkthroughMenu } from '@/modules/tutorials/walkthrough-menu';
import { useEffect, useRef, useState } from 'react';
import { logoutAction } from '@/app/login/actions';
import { Avatar } from '@/components/ui/avatar';
import { openWhatsNew } from './whats-new';
import { openReleaseJourney } from './release-journey';
import { useNotificationSwitch } from './browser-notifications';
import { portalPath, portalAuthPath } from '@coex/shared/core/portal-links';

/**
 * The person's own menu, at the top right: their avatar opens a menu holding the profile, the menu
 * order and sign out (John, 27 Sep 2026). Only the workspace name shows beside the avatar; the
 * role is an administrator's concern, not something a person needs on every screen.
 */
export function UserMenu({
  name,
  email,
  tenantName,
  newsUnseen = false,
  portal = false,
  notificationScope = '',
  portalTenantSlug,
}: {
  portal?: boolean;
  portalTenantSlug?: string;
  notificationScope?: string;
  name: string;
  email: string;
  tenantName: string;
  /** Something in What's new this person has not acknowledged yet. */
  newsUnseen?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const notifications = useNotificationSwitch(notificationScope);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      const outside =
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !box.current?.contains(event.target as Node);
      if (outside) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Your account: ${name}`}
        className="flex min-w-0 items-center gap-2.5 rounded-[var(--radius-control)] py-1 pr-1.5 pl-1 transition-colors hover:bg-[var(--color-surface-muted)]"
      >
        <span className="relative">
          <Avatar name={name} />
          {newsUnseen ? (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-brand-red)]"
            />
          ) : null}
        </span>
        <span className="hidden min-w-0 max-w-48 text-left xl:block">
          <span className="block truncate text-sm font-medium text-[var(--color-ink)]">{name}</span>
          <span className="block truncate text-xs text-[var(--color-ink-subtle)]">
            {tenantName}
          </span>
        </span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
          className="hidden text-[var(--color-ink-subtle)] xl:block"
        >
          <path
            d="M3 4.5 6 7.5l3-3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Your account"
          className="popup-glass fixed inset-x-4 top-16 z-50 p-1.5 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-1 sm:w-64"
        >
          <div className="border-b border-[var(--color-line)] px-2.5 pt-1.5 pb-2.5">
            <p className="truncate text-sm font-medium text-[var(--color-ink)]">{name}</p>
            <p className="truncate text-xs text-[var(--color-ink-subtle)]">{email}</p>
          </div>

          <div className="py-1">
            <MenuLink href="/install" onNavigate={() => setOpen(false)} icon={<InstallIcon />}>
              Install Worktello
            </MenuLink>
            <MenuLink
              href={portal ? `${portalPath(portalTenantSlug)}/profile` : '/profile'}
              onNavigate={() => setOpen(false)}
              icon={<PersonIcon />}
            >
              Edit profile
            </MenuLink>
            {portal ? (
              <>
                <MenuLink
                  href={portalAuthPath('/forgot-password', portalTenantSlug)}
                  onNavigate={() => setOpen(false)}
                  icon={<PersonIcon />}
                >
                  Reset password
                </MenuLink>
                <span
                  role="menuitem"
                  aria-disabled="true"
                  className="flex items-center gap-2.5 px-2.5 py-2 text-sm text-[var(--color-ink-muted)]"
                >
                  <SparkleIcon />
                  Tutorials <span className="ml-auto text-xs">Coming soon</span>
                </span>
              </>
            ) : (
              <MenuLink href="/menu-order" onNavigate={() => setOpen(false)} icon={<ListIcon />}>
                Arrange my menu
              </MenuLink>
            )}
            {notifications.state !== 'unsupported' || portal ? (
              <button
                type="button"
                role="menuitem"
                disabled={
                  notifications.state === 'blocked' || notifications.state === 'unsupported'
                }
                title={
                  notifications.state === 'unsupported'
                    ? 'Browser notifications are unavailable in this browser.'
                    : notifications.state === 'blocked'
                      ? 'Notifications are blocked for this site in your browser settings.'
                      : portal
                        ? 'Get a notification when support replies to your support request while Worktello is open in another tab.'
                        : 'Get a notification when a client writes on your support request or someone assigns you a task, while Worktello is open in another tab.'
                }
                onClick={() =>
                  notifications.state === 'on' ? notifications.turnOff() : notifications.turnOn()
                }
                className="flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-left text-sm text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)] disabled:opacity-60"
              >
                <span className="text-[var(--color-ink-subtle)]">
                  <BellIcon />
                </span>
                <span className="flex-1">Browser notifications</span>
                <span className="text-xs text-[var(--color-ink-subtle)]">
                  {notifications.state === 'unsupported'
                    ? 'Unavailable'
                    : notifications.state === 'on'
                      ? 'On'
                      : notifications.state === 'blocked'
                        ? 'Blocked'
                        : 'Off'}
                </span>
              </button>
            ) : null}
            {notifications.state === 'on' ? (
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-left text-sm hover:bg-[var(--color-surface-muted)]"
                onClick={notifications.testNotification}
              >
                <BellIcon />
                Test notification
              </button>
            ) : null}
            {notifications.feedback ? (
              <p role="status" className="px-2.5 py-2 text-xs text-[var(--color-ink-muted)]">
                {notifications.feedback}
              </p>
            ) : null}
            {!portal ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  openWhatsNew();
                }}
                className="flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-left text-sm text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
              >
                <span className="text-[var(--color-ink-subtle)]">
                  <SparkleIcon />
                </span>
                <span className="flex-1">What&apos;s new</span>
                {newsUnseen ? (
                  <span className="rounded-full bg-[var(--color-brand-red)] px-1.5 text-[10px] font-semibold text-white">
                    New
                  </span>
                ) : null}
              </button>
            ) : null}
          </div>

          {!portal && <GuidedWalkthroughMenu onSelect={() => setOpen(false)} />}
          {!portal ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                openReleaseJourney();
              }}
              className="flex min-h-10 w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-left text-sm text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
            >
              <span aria-hidden="true">↗</span>Take the 5-step tour
            </button>
          ) : null}

          <form action={logoutAction} className="border-t border-[var(--color-line)] pt-1">
            {portal && portalTenantSlug && (
              <input type="hidden" name="tenant" value={portalTenantSlug} />
            )}
            <button
              type="submit"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-left text-sm text-[var(--color-status-alert)] transition-colors hover:bg-[var(--color-status-alert-soft)]"
            >
              <SignOutIcon />
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  icon,
  children,
  onNavigate,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onNavigate: () => void;
}) {
  return (
    <Link
      prefetch={false}
      href={href}
      role="menuitem"
      onClick={onNavigate}
      className="flex items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-sm text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
    >
      <span className="text-[var(--color-ink-subtle)]">{icon}</span>
      {children}
    </Link>
  );
}

const stroke = {
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function InstallIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 2v8m-3-3 3 3 3-3M3 11v3h10v-3" {...stroke} />
    </svg>
  );
}

function PersonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="5.5" r="2.5" {...stroke} />
      <path d="M3 13.5c.6-2.3 2.6-3.5 5-3.5s4.4 1.2 5 3.5" {...stroke} />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" {...stroke} />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M7 15.5H4a1.5 1.5 0 0 1-1.5-1.5V4A1.5 1.5 0 0 1 4 2.5h3" {...stroke} />
      <path d="M11.5 12 15 9l-3.5-3M15 9H7" {...stroke} />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4 11V7a4 4 0 0 1 8 0v4l1 1.5H3zM6.5 14a1.5 1.5 0 0 0 3 0" {...stroke} />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 1.8 9.3 6l4.2 1.3-4.2 1.3L8 12.8 6.7 8.6 2.5 7.3 6.7 6zM12.8 11.5l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5z"
        {...stroke}
      />
    </svg>
  );
}
