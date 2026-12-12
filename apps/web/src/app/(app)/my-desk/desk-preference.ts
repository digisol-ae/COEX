'use client';

import { useSyncExternalStore } from 'react';

/*
 * Per-browser on/off choices for My Desk (which panels are collapsed), kept in a tiny external
 * store like the sidebar's collapsed groups (components/navigation/collapsed-store.ts): the server
 * always renders the default, and the browser reads its saved choice on the first render without
 * a hydration mismatch. Without storage a choice cannot be kept, so the default applies.
 */
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function read(key: string) {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function useDeskFlag(key: string): [boolean, (next: boolean) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => false,
  );
  const set = (next: boolean) => {
    try {
      window.localStorage.setItem(key, next ? '1' : '0');
    } catch {
      // Without storage the choice cannot be kept; the default applies.
    }
    listeners.forEach((listener) => listener());
  };
  return [value, set];
}
