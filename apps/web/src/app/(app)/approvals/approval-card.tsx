'use client';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
export function ApprovalCard({
  title,
  count,
  children,
  id,
}: {
  title: string;
  count: number;
  children: ReactNode;
  id?: string;
}) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function openLinkedCard() {
      if (id && window.location.hash === `#${id}` && disclosure.current) {
        disclosure.current.open = true;
        disclosure.current.scrollIntoView({ block: 'start' });
      }
    }
    openLinkedCard();
    window.addEventListener('hashchange', openLinkedCard);
    return () => window.removeEventListener('hashchange', openLinkedCard);
  }, [id]);
  return (
    <details
      ref={disclosure}
      id={id}
      className="group card-tint rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-sm"
    >
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-5 py-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">
          ▸
        </span>
        <span className="flex-1">{title}</span>
        <span
          aria-label={`${count} pending ${title.toLowerCase()}`}
          className={`rounded-full px-2.5 py-1 text-xs ${count ? 'bg-[var(--color-status-alert-soft)] text-[var(--color-status-alert)]' : 'bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)]'}`}
        >
          {count}
        </span>
      </summary>
      <div className="border-t border-[var(--color-line)] px-5 py-4">{children}</div>
    </details>
  );
}
