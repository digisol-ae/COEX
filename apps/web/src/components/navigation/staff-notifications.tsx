'use client';
import { formatTimestamp as appTimestamp } from '@coex/shared/core/date-format';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Item = { id: string; title: string; body: string; url: string; at: string; read: boolean };
export function StaffNotifications() {
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const response = await fetch('/api/staff-notifications', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        if (active) {
          setItems(data.items);
          setError('');
        }
      } catch {
        if (active) setError('Notifications could not refresh.');
      }
    }
    void poll();
    const interval = setInterval(poll, 30_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);
  const unread = items.filter((item) => !item.read).length;
  async function mark(ids: string[]) {
    try {
      const response = await fetch('/api/staff-notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      if (!response.ok) throw new Error('Could not mark notifications as read.');
      setItems((current) =>
        current.map((item) => (ids.includes(item.id) ? { ...item, read: true } : item)),
      );
    } catch {
      setError('Could not mark notifications as read.');
    }
  }
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 items-center gap-1 rounded px-2 text-sm hover:bg-[var(--color-surface-muted)]"
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        <span className="sr-only">Notifications</span>
        {unread ? <b>{unread}</b> : null}
      </button>
      {open ? (
        <>
          <button
            aria-label="Close notifications"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setOpen(false)}
          />
          <section
            aria-label="Notifications"
            className="absolute right-0 z-40 mt-2 max-h-[70vh] w-80 max-w-[90vw] overflow-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-3 shadow-lg"
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-semibold">Notifications</h2>
              {unread ? (
                <button
                  type="button"
                  className="text-xs underline"
                  onClick={() => void mark(items.filter((i) => !i.read).map((i) => i.id))}
                >
                  Mark all read
                </button>
              ) : null}
            </div>
            {error ? (
              <p role="alert" className="text-xs">
                {error}
              </p>
            ) : null}
            {!items.length ? (
              <p className="text-sm text-[var(--color-ink-muted)]">No notifications yet.</p>
            ) : (
              <ul>
                {items.map((item) => (
                  <li key={item.id} className="border-t border-[var(--color-line)] py-2">
                    <Link
                      href={item.url}
                      onClick={() => {
                        void mark([item.id]);
                        setOpen(false);
                      }}
                      className="block text-sm hover:underline"
                    >
                      <span className={!item.read ? 'font-semibold' : ''}>{item.title}</span>
                      <p className="mt-1 line-clamp-3 whitespace-pre-line text-xs text-[var(--color-ink-muted)]">
                        {item.body}
                      </p>
                      <time className="text-xs" dateTime={item.at}>
                        {appTimestamp(new Date(item.at))}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
