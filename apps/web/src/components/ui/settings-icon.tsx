import { clsx } from 'clsx';
import type { ComponentProps } from 'react';

/** Shared settings gear for navigation and settings controls. */
export function SettingsIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19.39 8.94 L22.34 10.18 L22.34 13.82 L19.39 15.06 L20.60 18.02 L18.02 20.60 L15.06 19.39 L13.82 22.34 L10.18 22.34 L8.94 19.39 L5.98 20.60 L3.40 18.02 L4.61 15.06 L1.66 13.82 L1.66 10.18 L4.61 8.94 L3.40 5.98 L5.98 3.40 L8.94 4.61 L10.18 1.66 L13.82 1.66 L15.06 4.61 L18.02 3.40 L20.60 5.98 L19.39 8.94 Z" />
      <circle cx="12" cy="12" r="3.25" />
    </svg>
  );
}

export function SettingsButton({
  label,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & { label: string }) {
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      data-tooltip={label}
      className={clsx(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm transition-colors hover:border-[var(--color-line-strong)] hover:bg-[var(--color-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2',
        className,
      )}
    >
      <SettingsIcon />
    </button>
  );
}
