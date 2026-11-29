'use client';
import { createContext, useContext, useState, useTransition, type ReactNode } from 'react';
import { setMyFocusAction } from '@/app/(app)/my-desk/focus-actions';
import { useToast } from '@/components/ui/toast';

const FocusContext = createContext<{
  keys: string[];
  set: (key: string, selected: boolean) => void;
} | null>(null);
export function FocusProvider({
  initialKeys,
  children,
}: {
  initialKeys: string[];
  children: ReactNode;
}) {
  const [keys, setKeys] = useState(initialKeys);
  const incoming = initialKeys.join(',');
  const [previous, setPrevious] = useState(incoming);
  if (incoming !== previous) {
    setPrevious(incoming);
    setKeys(initialKeys);
  }
  return (
    <FocusContext.Provider
      value={{
        keys,
        set: (key, selected) =>
          setKeys((current) =>
            selected ? [...new Set([...current, key])] : current.filter((item) => item !== key),
          ),
      }}
    >
      {children}
    </FocusContext.Provider>
  );
}

export function DeskFocusButton({
  kind,
  itemId,
  compact = false,
}: {
  kind: 'task' | 'project';
  itemId: string;
  compact?: boolean;
}) {
  const focus = useContext(FocusContext);
  const [pending, start] = useTransition();
  const { showToast } = useToast();
  if (!focus) return null;
  const key = `${kind}:${itemId}`;
  const selected = focus.keys.includes(key);
  const label = selected ? 'Remove from my focus' : 'Add to my focus';
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={label}
      title={label}
      aria-pressed={selected}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--color-line)] text-sm hover:bg-[var(--color-surface-muted)] disabled:opacity-50 ${compact ? 'h-8 w-8' : 'px-3 py-2'} ${selected ? 'text-[var(--color-status-ok)]' : ''}`}
      onClick={(event) => {
        event.stopPropagation();
        start(async () => {
          try {
            const result = await setMyFocusAction(kind, itemId, !selected);
            if (result.error) {
              showToast(result.error, 'alert');
              return;
            }
            focus.set(key, !selected);
            showToast(selected ? 'Removed from My Focus.' : 'Added to My Focus.');
          } catch {
            showToast('Could not update My Desk. Please try again.', 'alert');
          }
        });
      }}
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill={selected ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <path d="M6 3h12v18l-6-4-6 4V3Z" />
      </svg>
      {!compact && (pending ? 'Saving…' : label)}
    </button>
  );
}
