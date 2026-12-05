'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui';

/** The warning never intercepts Post. Its own target supports hover, keyboard and touch. */
export function PostUpdateButton({
  pending,
  label = 'Post',
  variant,
}: {
  pending: boolean;
  label?: string;
  variant?: 'secondary';
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [mentioned, setMentioned] = useState(false);
  const [open, setOpen] = useState(false);
  const id = useId();
  useEffect(() => {
    const form = wrapper.current?.closest('form');
    if (!form) return;
    const update = () => {
      setMentioned(new FormData(form).getAll('mentionIds').length > 0);
      setOpen(false);
    };
    form.addEventListener('mentionschange', update);
    form.addEventListener('reset', update);
    update();
    return () => {
      form.removeEventListener('mentionschange', update);
      form.removeEventListener('reset', update);
    };
  }, []);
  const info =
    'No one is mentioned. Posting this update will not send an email notification. Use @ to notify someone.';
  return (
    <div
      ref={wrapper}
      className="relative inline-flex items-stretch"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <Button
        type="submit"
        aria-describedby={!mentioned && open ? id : undefined}
        variant={variant}
        disabled={pending}
        className={!mentioned ? 'pr-9' : undefined}
      >
        {pending ? 'Posting…' : label}
      </Button>
      {!mentioned ? (
        <>
          <button
            type="button"
            aria-label="Email notification information"
            aria-describedby={open ? id : undefined}
            aria-expanded={open}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onClick={() => setOpen(true)}
            className={`${variant === 'secondary' ? 'text-[var(--color-ink-muted)]' : 'text-[var(--color-ink-inverse)]'} absolute inset-y-0 right-0 flex w-8 items-center justify-center rounded-r focus-visible:outline-2`}
          >
            <span
              aria-hidden="true"
              className="flex h-4 w-4 items-center justify-center rounded-full border text-xs font-bold"
            >
              !
            </span>
          </button>
          {open ? (
            <span
              id={id}
              role="tooltip"
              className="absolute right-0 bottom-full z-40 mb-2 w-64 max-w-[80vw] rounded border border-[var(--color-line)] bg-[var(--color-surface)] p-2 text-xs text-[var(--color-ink)] shadow-lg"
            >
              {info}
            </span>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
