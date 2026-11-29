'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { RELEASE_JOURNEY_EVENT, type JourneyStep } from '@/modules/core/release-journey';
import { acknowledgeReleaseJourneyAction } from '@/app/(app)/preferences/actions';

export function openReleaseJourney() {
  window.dispatchEvent(new Event(RELEASE_JOURNEY_EVENT));
}
export function ReleaseJourney({ seen, steps }: { seen: boolean; steps: JourneyStep[] }) {
  const [open, setOpen] = useState(!seen);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const router = useRouter();
  useEffect(() => {
    const replay = () => {
      setIndex(0);
      setError('');
      setOpen(true);
    };
    window.addEventListener(RELEASE_JOURNEY_EVENT, replay);
    return () => window.removeEventListener(RELEASE_JOURNEY_EVENT, replay);
  }, []);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current?.close();
    if (open) heading.current?.focus();
  }, [open, index]);
  function finish(outcome: 'completed' | 'skipped') {
    start(async () => {
      try {
        const result = await acknowledgeReleaseJourneyAction(outcome);
        if (result.error) {
          setError(result.error);
          return;
        }
        setOpen(false);
        router.refresh();
      } catch {
        setError('Could not save your tour preference. Please try again.');
      }
    });
  }
  const step = steps[index];
  if (!step) return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="release-journey-title"
      aria-describedby="release-journey-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) finish('skipped');
      }}
      className="card-tint m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-[var(--color-ink)] shadow-xl backdrop:bg-[var(--color-popup-backdrop)]"
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-[var(--color-ink-muted)]">
          MAJOR RELEASE · A quick look around
        </p>
        <span className="text-xs tabular-nums">
          {index + 1} / {steps.length}
        </span>
      </div>
      <div aria-label={`Step ${index + 1} of ${steps.length}`} className="mb-5 flex gap-1.5">
        {steps.map((_, i) => (
          <span
            key={i}
            className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-[var(--color-person-4)]' : 'bg-[var(--color-line)]'}`}
          />
        ))}
      </div>
      <h2
        ref={heading}
        tabIndex={-1}
        id="release-journey-title"
        className="text-xl font-semibold outline-none"
      >
        {step.title}
      </h2>
      <p
        id="release-journey-description"
        className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]"
      >
        {step.description}
      </p>
      <button
        type="button"
        disabled={pending}
        className="mt-4 min-h-10 text-sm font-medium underline underline-offset-4"
        onClick={() => router.push(step.href)}
      >
        {step.action} ↗
      </button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-[var(--color-status-alert)]">
          {error}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-line)] pt-4">
        <button
          type="button"
          disabled={pending}
          onClick={() => finish('skipped')}
          className="min-h-10 px-2 text-sm text-[var(--color-ink-muted)]"
        >
          Skip tour
        </button>
        <div className="flex gap-2">
          {index > 0 ? (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setIndex(index - 1);
                router.push(steps[index - 1].href);
              }}
            >
              Back
            </Button>
          ) : null}
          <Button
            disabled={pending}
            onClick={() => {
              if (index === steps.length - 1) finish('completed');
              else {
                setIndex(index + 1);
                router.push(steps[index + 1].href);
              }
            }}
          >
            {pending ? 'Saving…' : index === steps.length - 1 ? 'Finish tour' : 'Next'}
          </Button>
        </div>
      </div>
      <p className="mt-3 text-xs text-[var(--color-ink-muted)]">
        You can replay this journey from your account menu.
      </p>
    </dialog>
  );
}
