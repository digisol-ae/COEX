'use client';
import { useState, type ReactNode } from 'react';

/** Search within existing checkbox menus without clearing selections outside the result set. */
export function SearchMenu<T extends { id: string }>({
  options,
  label,
  text,
  children,
  header,
  footer,
}: {
  options: T[];
  label: string;
  text: (option: T) => string;
  children: (option: T) => ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const matches = options.filter((option) =>
    text(option).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  return (
    <div className="w-64 max-w-[calc(100vw-2rem)]">
      <input
        autoFocus
        type="search"
        aria-label={`Search ${label}`}
        placeholder="Type to search…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault();
        }}
        className="mb-1 min-h-11 w-full rounded border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-sm"
      />
      <div className="max-h-60 overflow-y-auto">
        {header}
        {matches.map((option) => (
          <div key={option.id}>{children(option)}</div>
        ))}
        {!matches.length ? (
          <p role="status" className="px-2 py-3 text-sm text-[var(--color-ink-muted)]">
            No matching options.
          </p>
        ) : null}
        {footer}
      </div>
    </div>
  );
}
