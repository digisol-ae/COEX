'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { walkthroughProgressAction } from '@/app/(app)/setup/tutorials/walkthrough-actions';
import { automaticWalkthroughs, walkthroughPosition } from './walkthrough-definitions';
import type { WalkthroughTour } from './walkthrough.service';

const Context = createContext<{ tours: WalkthroughTour[]; start: (id: string) => void }>({
  tours: [],
  start: () => {},
});
export const useGuidedWalkthroughs = () => useContext(Context);
type Active = { tour: WalkthroughTour; index: number; preview: boolean };
type Bounds = { left: number; right: number; top: number; bottom: number };
export function GuidedWalkthroughProvider({
  tours,
  children,
}: {
  tours: WalkthroughTour[];
  children: ReactNode;
}) {
  const pathname = usePathname(),
    router = useRouter();
  const [active, setActive] = useState<Active | null>(null);
  const [choices, setChoices] = useState(false);
  const [progress, setProgress] = useState(() =>
    Object.fromEntries(tours.map((t) => [t.id, t.progress])),
  );
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [placementKey, setPlacementKey] = useState('');
  const [missing, setMissing] = useState(false),
    [blocked, setBlocked] = useState(false);
  const [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const panel = useRef<HTMLElement>(null),
    autoVisited = useRef(false),
    target = useRef<Element | null>(null);
  const activeRef = useRef(active);
  const pendingRef = useRef(pending);
  useEffect(() => {
    activeRef.current = active;
    pendingRef.current = pending;
  }, [active, pending]);
  const [position, setPosition] = useState({ left: 12, top: 72, width: 340 });
  const step = active?.tour.steps[active.index];
  const stepKey = active ? `${active.tour.id}:${active.index}:${pathname}` : '';
  async function persist(
    tour: WalkthroughTour,
    index: number,
    status: 'active' | 'skipped' | 'completed',
    preview = false,
  ) {
    if (preview) return true;
    pendingRef.current = true;
    setPending(true);
    setError('');
    try {
      const result = await walkthroughProgressAction({
        id: tour.id,
        version: tour.version,
        step: tour.steps[index].target,
        status,
      });
      if (result.error) {
        setError(result.error);
        return false;
      }
      setProgress((p) => ({
        ...p,
        [tour.id]: {
          status,
          step: tour.steps[index].target,
          version: tour.version,
          major: tour.major,
        },
      }));
      return true;
    } catch {
      setError('Could not save progress. Please try again.');
      return false;
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }
  async function start(id: string, resume = false) {
    const tour = tours.find((t) => t.id === id);
    if (!tour) return;
    autoVisited.current = true;
    setChoices(false);
    setError('');
    const saved = progress[id] ?? tour.progress;
    const index =
      resume && saved
        ? Math.max(
            0,
            tour.steps.findIndex((s) => s.target === saved.step),
          )
        : 0;
    setActive({ tour, index, preview: false });
    if (pathname === '/payroll/my-pay' || !pathname.startsWith('/payroll')) router.push('/payroll');
    await persist(tour, index, 'active');
  }
  async function move(index: number) {
    const a = activeRef.current;
    if (!a || pendingRef.current) return;
    if (await persist(a.tour, index, 'active', a.preview)) setActive({ ...a, index });
  }
  async function finish(status: 'skipped' | 'completed') {
    const a = activeRef.current;
    if (!a || pendingRef.current) return;
    if (await persist(a.tour, a.index, status, a.preview)) {
      setActive(null);
      setError('');
    }
  }
  useEffect(() => {
    const preview = (event: Event) => {
      const tour = (event as CustomEvent<WalkthroughTour>).detail;
      if (!tours.some((t) => t.id === tour?.id)) return;
      autoVisited.current = true;
      setChoices(false);
      setActive({ tour, index: 0, preview: true });
      router.push('/payroll');
    };
    window.addEventListener('worktello:walkthrough-preview', preview);
    return () => window.removeEventListener('worktello:walkthrough-preview', preview);
  }, [tours, router]);
  useEffect(() => {
    if (
      active ||
      choices ||
      autoVisited.current ||
      !pathname.startsWith('/payroll') ||
      pathname.startsWith('/payroll/my-pay')
    )
      return;
    const check = () => {
      if (document.querySelector('dialog[open], aside[aria-label="Tutorial player"]')) return;
      const available = automaticWalkthroughs(
        tours.map((t) => ({ ...t, progress: progress[t.id] ?? t.progress })),
      );
      if (!available.length) return;
      autoVisited.current = true;
      if (available.length > 1) setChoices(true);
      else void start(available[0].id, true);
    };
    check();
    const timer = window.setInterval(check, 500);
    return () => clearInterval(timer);
    // The first-open decision is local; account persistence prevents future automatic repeats.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, tours, progress, active, choices]);
  useEffect(() => {
    if (!step || !active) return;
    let disposed = false,
      routed = false,
      scrolled: Element | null = null;
    const since = Date.now();
    target.current = null;
    const place = (next: Bounds) => {
      setPlacementKey(`${active.tour.id}:${active.index}:${pathname}`);
      setBounds((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );
      const p = walkthroughPosition(
        next,
        innerWidth,
        innerHeight,
        340,
        panel.current?.getBoundingClientRect().height ?? 300,
      );
      setPosition((previous) => (JSON.stringify(previous) === JSON.stringify(p) ? previous : p));
    };
    const check = () => {
      if (disposed) return;
      const modal = Boolean(
        document.querySelector('dialog[open], aside[aria-label="Tutorial player"]'),
      );
      setBlocked(modal);
      if (modal) return;
      // Reveal disclosure content before highlighting its real target; no form is submitted.
      const candidate = document.querySelector(step.selector);
      if (candidate) {
        let parent = candidate.parentElement;
        while (parent) {
          if (parent instanceof HTMLDetailsElement) parent.open = true;
          parent = parent.parentElement;
        }
      }
      const found = Array.from(document.querySelectorAll(step.selector)).find(
        (el) => el.getClientRects().length,
      );
      target.current = found ?? null;
      if (found) {
        setMissing(false);
        if (scrolled !== found) {
          scrolled = found;
          found.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        }
        const rect = found.getBoundingClientRect();
        const next = {
          left: Math.max(8, rect.left),
          right: Math.min(innerWidth - 8, rect.right),
          top: Math.max(8, rect.top),
          bottom: Math.min(innerHeight - 8, rect.bottom),
        };
        place(next);
      } else {
        if (
          !routed &&
          pathname !== step.path &&
          !(
            ['breakdown', 'calculate', 'approve', 'payment', 'payslip'].includes(step.target) &&
            pathname.startsWith('/payroll/runs/')
          )
        ) {
          routed = true;
          router.push(step.path);
        }
        const waiting = Date.now() - since > 1800;
        setMissing(waiting);
        if (waiting) {
          const anchor = document.querySelector(
            '[data-walkthrough="payroll-runs"], [data-walkthrough="payroll-navigation"]',
          );
          const rect = anchor?.getBoundingClientRect();
          const next = rect
            ? {
                left: Math.max(12, rect.left),
                right: Math.min(innerWidth - 12, rect.right),
                top: Math.max(80, rect.top),
                bottom: Math.min(innerHeight - 12, Math.max(100, rect.top + 48)),
              }
            : { left: innerWidth - 48, right: innerWidth - 12, top: 72, bottom: 96 };
          place(next);
        }
      }
    };
    const reset = window.setTimeout(() => {
      setBounds(null);
      setMissing(false);
      check();
    }, 0);
    const timer = window.setInterval(check, 250);
    const clicked = (event: MouseEvent) => {
      if (
        step.mode !== 'click' ||
        !target.current?.contains(event.target as Node) ||
        pendingRef.current
      )
        return;
      // Observe a genuine user click; never invoke application controls ourselves.
      if (active.index + 1 < active.tour.steps.length) void move(active.index + 1);
      else void finish('completed');
    };
    document.addEventListener('click', clicked, true);
    return () => {
      disposed = true;
      clearTimeout(reset);
      clearInterval(timer);
      document.removeEventListener('click', clicked, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, active?.index, pathname, router]);
  const menuTours = tours.map((t) => ({
    ...t,
    progress: progress[t.id] ?? t.progress,
    updated: Boolean(
      (progress[t.id] ?? t.progress) && t.major > (progress[t.id] ?? t.progress)!.major,
    ),
  }));
  return (
    <Context.Provider value={{ tours: menuTours, start: (id) => void start(id) }}>
      {children}
      {choices && !active && (
        <aside
          aria-label="Choose a Payroll walkthrough"
          className="fixed top-20 right-3 z-50 max-h-[75vh] w-[min(340px,calc(100vw-24px))] overflow-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 text-[var(--color-ink)] shadow-xl"
        >
          <h2 className="font-semibold">What would you like to learn?</h2>
          <p className="my-2 text-sm">Choose a Payroll walkthrough for your responsibilities.</p>
          <div className="space-y-2">
            {menuTours.map((tour) => (
              <Button key={tour.id} variant="secondary" onClick={() => void start(tour.id, true)}>
                {tour.title.replace('Payroll · ', '')}
              </Button>
            ))}
          </div>
          {error && (
            <p role="alert" className="mt-2 text-sm">
              {error}
            </p>
          )}
          <Button
            variant="secondary"
            disabled={pending}
            className="mt-3"
            onClick={async () => {
              const results = [];
              for (const tour of menuTours.filter(
                (t) => !t.progress || t.progress.status === 'active',
              ))
                results.push(await persist(tour, 0, 'skipped'));
              if (results.every(Boolean)) setChoices(false);
            }}
          >
            Skip Payroll tours for now
          </Button>
        </aside>
      )}
      {active && step && !blocked && placementKey === stepKey && (
        <>
          {bounds && !missing && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-40 rounded-lg border-2 border-[var(--color-person-4)] shadow-[0_0_0_4px_var(--color-surface)]"
              style={{
                left: bounds.left - 3,
                top: bounds.top - 3,
                width: Math.max(0, bounds.right - bounds.left + 6),
                height: Math.max(0, bounds.bottom - bounds.top + 6),
              }}
            />
          )}
          <aside
            ref={panel}
            aria-label="Guided walkthrough"
            aria-live="polite"
            onKeyDown={(e) => {
              if (e.key === 'Escape') void finish('skipped');
            }}
            className="fixed z-50 max-h-[calc(100dvh-24px)] overflow-auto rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface)] p-4 text-[var(--color-ink)] shadow-xl"
            style={position}
          >
            <p className="text-xs text-[var(--color-ink-muted)]">
              {active.preview ? 'PREVIEW · ' : ''}
              {active.tour.title} · Step {active.index + 1} of {active.tour.steps.length}
            </p>
            <h2 className="mt-2 font-semibold">{step.title}</h2>
            <p className="mt-2 text-sm">{step.body}</p>
            {missing ? (
              <p className="mt-3 text-sm text-[var(--color-ink-muted)]">{step.missing}</p>
            ) : !bounds ? (
              <p role="status" className="mt-3 text-sm">
                Waiting for this screen…
              </p>
            ) : step.mode === 'click' ? (
              <p className="mt-3 text-sm font-medium">Click the highlighted item to continue.</p>
            ) : null}
            {error && (
              <p role="alert" className="mt-2 text-sm">
                {error}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={pending || active.index === 0}
                onClick={() => void move(active.index - 1)}
              >
                Back
              </Button>
              {active.index === active.tour.steps.length - 1 ? (
                <Button disabled={pending} onClick={() => void finish('completed')}>
                  {active.preview ? 'Close preview' : 'Finish'}
                </Button>
              ) : (
                (step.mode === 'info' || missing) && (
                  <Button disabled={pending} onClick={() => void move(active.index + 1)}>
                    {missing ? 'Continue' : 'Next'}
                  </Button>
                )
              )}
              <Button variant="secondary" disabled={pending} onClick={() => void finish('skipped')}>
                {active.preview ? 'Close preview' : 'Skip'}
              </Button>
              {error && (
                <Button
                  variant="secondary"
                  disabled={pending}
                  onClick={() => void persist(active.tour, active.index, 'active', active.preview)}
                >
                  Retry save
                </Button>
              )}
            </div>
          </aside>
        </>
      )}
    </Context.Provider>
  );
}
