import Link from 'next/link';
import { clsx } from 'clsx';
import type { ComponentProps, ReactNode } from 'react';

/**
 * Small icon buttons for secondary actions, each with a tooltip saying what it does (John,
 * 26 Sep 2026). Primary actions such as Save keep their words: a label on the one thing a screen
 * is for is clearer than any picture.
 *
 * The tooltip is the label itself, shown on hover and on keyboard focus, and read out by screen
 * readers, so an icon never stands without a name. Icons are drawn here rather than taken from a
 * package, in one stroke style, because the rest of COEX already draws its own.
 */

export type IconName =
  | 'grid'
  | 'status'
  | 'priority'
  | 'queue'
  | 'customer'
  | 'contact'
  | 'clock'
  | 'clockAdd'
  | 'share'
  | 'attachment'
  | 'message'
  | 'preview'
  | 'previous'
  | 'next'
  | 'edit'
  | 'remove'
  | 'history'
  | 'download'
  | 'lock'
  | 'key'
  | 'access'
  | 'unlink'
  | 'open'
  | 'expand'
  | 'add'
  | 'archive'
  | 'restore'
  | 'close'
  | 'back'
  | 'alert'
  | 'calendar'
  | 'filter'
  | 'inbox'
  | 'search'
  | 'info';

const PATHS: Record<Exclude<IconName, 'clockAdd' | 'share'>, ReactNode> = {
  grid: (
    <>
      <rect x="2" y="2" width="4.5" height="4.5" rx=".7" />
      <rect x="9.5" y="2" width="4.5" height="4.5" rx=".7" />
      <rect x="2" y="9.5" width="4.5" height="4.5" rx=".7" />
      <rect x="9.5" y="9.5" width="4.5" height="4.5" rx=".7" />
    </>
  ),
  status: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="m5.5 8 1.7 1.7 3.3-3.4" />
    </>
  ),
  priority: <path d="M4 13V3h8l-1.5 2L12 7H4" />,
  queue: (
    <>
      <path d="M3 4h10M3 8h10M3 12h10" />
      <circle cx="1" cy="4" r=".3" />
      <circle cx="1" cy="8" r=".3" />
      <circle cx="1" cy="12" r=".3" />
    </>
  ),
  customer: (
    <>
      <path d="M3 13V3h10v10M1 13h14M6 13V9h4v4M5 5h1M10 5h1" />
    </>
  ),
  contact: (
    <>
      <circle cx="8" cy="5" r="2.5" />
      <path d="M3 13a5 5 0 0 1 10 0" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 4.5V8l2.5 1.5" />
    </>
  ),
  attachment: (
    <path d="m6 10 4.5-4.5a1.4 1.4 0 0 1 2 2L7 13a3 3 0 0 1-4.2-4.2L9 2.6a2.1 2.1 0 0 1 3 3l-5.5 5.5" />
  ),
  message: <path d="M2 3h12v8H6l-4 3z" />,
  preview: (
    <>
      <path d="M1.5 8s2-4.5 6.5-4.5S14.5 8 14.5 8 12.5 12.5 8 12.5 1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="2" />
    </>
  ),
  previous: <path d="M10 3.5 5.5 8l4.5 4.5" />,
  next: <path d="M6 3.5 10.5 8 6 12.5" />,
  edit: (
    <>
      <path d="M10.5 3 13 5.5 6 12.5l-3 .5.5-3z" />
      <path d="M9.5 4 12 6.5" />
    </>
  ),
  remove: (
    <>
      <path d="M3 4.5h10M6.5 4.5V3h3v1.5" />
      <path d="M4.5 4.5 5 13h6l.5-8.5M7 7v3.5M9 7v3.5" />
    </>
  ),
  history: (
    <>
      <path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9" />
      <path d="M2.5 2.5v2.5H5M8 5.5V8l2 1.5" />
    </>
  ),
  download: <path d="M8 2.5v7.5M4.5 6.5 8 10l3.5-3.5M3 13h10" />,
  lock: (
    <>
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </>
  ),
  key: (
    <>
      <circle cx="5.5" cy="10.5" r="2.5" />
      <path d="M7.3 8.7 13 3M11 5l1.5 1.5M9.5 6.5 11 8" />
    </>
  ),
  access: (
    <>
      <path d="M8 2 13 4v3.5c0 3-2.2 5.3-5 6.5-2.8-1.2-5-3.5-5-6.5V4z" />
      <path d="m6 8 1.5 1.5L10.5 6.5" />
    </>
  ),
  unlink: (
    <>
      <path d="M6.5 9.5 9.5 6.5M7 4.5l1-1a2.5 2.5 0 0 1 3.5 3.5l-1 1M9 11.5l-1 1A2.5 2.5 0 0 1 4.5 9l1-1" />
      <path d="M2.5 2.5l2 2M11.5 11.5l2 2" />
    </>
  ),
  open: <path d="M9 3h4v4M13 3 7.5 8.5M11.5 9.5V13H3V4.5h3.5" />,
  expand: <path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9" />,
  add: <path d="M8 3v10M3 8h10" />,
  archive: (
    <>
      <rect x="2.5" y="3" width="11" height="3" rx="1" />
      <path d="M3.5 6v6.5h9V6M6.5 8.5h3" />
    </>
  ),
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  back: <path d="M13 8H3.5M7.5 4 3.5 8l4 4" />,
  alert: (
    <>
      <path d="M8 2.5 14 13H2z" />
      <path d="M8 6v3.5m0 2h.01" />
    </>
  ),
  calendar: (
    <>
      <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
      <path d="M5 2v3m6-3v3M2.5 6.5h11" />
    </>
  ),
  filter: <path d="M2.5 3.5h11M4.5 8h7m-5 4.5h3" />,
  inbox: (
    <>
      <path d="M2.5 3.5h11l1 7v2h-13v-2z" />
      <path d="M2.8 9h3l.8 1.5h2.8l.8-1.5h3" />
    </>
  ),
  info: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 7v4M8 4.5h.01" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="m10.5 10.5 3 3" />
    </>
  ),
  restore: (
    <>
      <path d="M3 8a5 5 0 1 0 1.5-3.5" />
      <path d="M3 2.5V5h2.5" />
    </>
  ),
};

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  if (name === 'clockAdd' || name === 'share') {
    const mask =
      name === 'clockAdd' ? 'url("/brand/add-time.png")' : 'url("/brand/share-send.png")';
    return (
      <span
        aria-hidden="true"
        className="block shrink-0"
        style={{
          width: size,
          height: size,
          backgroundColor: 'currentColor',
          maskImage: mask,
          WebkitMaskImage: mask,
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
        }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

type Tone = 'default' | 'danger';

function classesFor(tone: Tone, className?: string) {
  return clsx(
    'has-tooltip inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-transparent transition-colors disabled:pointer-events-none disabled:opacity-30',
    tone === 'danger'
      ? 'text-[var(--color-ink-subtle)] hover:bg-[var(--color-status-alert-soft)] hover:text-[var(--color-status-alert)]'
      : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]',
    className,
  );
}

/** A button showing only an icon. `label` is its tooltip and its accessible name. */
export function IconButton({
  icon,
  label,
  iconSize = 16,
  tone = 'default',
  className,
  type = 'button',
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & {
  icon: IconName;
  label: string;
  iconSize?: number;
  tone?: Tone;
}) {
  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      data-tooltip={label}
      className={classesFor(tone, className)}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
}

/** The same, for an action that is a link: a download, or another page. */
export function IconLink({
  icon,
  label,
  tone = 'default',
  className,
  ...props
}: Omit<ComponentProps<typeof Link>, 'children'> & {
  icon: IconName;
  label: string;
  tone?: Tone;
}) {
  return (
    <Link
      prefetch={false}
      {...props}
      aria-label={label}
      data-tooltip={label}
      className={classesFor(tone, className)}
    >
      <Icon name={icon} />
    </Link>
  );
}
