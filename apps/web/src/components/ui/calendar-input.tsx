'use client';
import { useEffect, useRef, useState, type ChangeEvent, type ComponentProps } from 'react';
import {
  calendarInputDisplay,
  parseCalendarDisplay,
  type CalendarInputType,
} from '@coex/shared/core/date-input';

/** Consistent visible dates with native calendar selection and unchanged ISO form payloads. */
export function CalendarInput({
  type = 'date',
  value,
  defaultValue,
  name,
  onChange,
  ref,
  className,
  min,
  max,
  required,
  disabled,
  readOnly,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { type?: CalendarInputType }) {
  const initial = String(value ?? defaultValue ?? '');
  const [canonical, setCanonical] = useState(initial);
  const [draft, setDraft] = useState(() => calendarInputDisplay(initial, type));
  const [lastValue, setLastValue] = useState(value);
  const textRef = useRef<HTMLInputElement | null>(null);
  const picker = useRef<HTMLInputElement | null>(null);
  if (value !== lastValue) {
    setLastValue(value);
    const next = String(value ?? '');
    setCanonical(next);
    setDraft(calendarInputDisplay(next, type));
  }
  const hint = type === 'month' ? 'Jan2026' : type === 'date' ? 'dd-mm-yyyy' : 'dd-mm-yyyy hh:mm';
  useEffect(() => {
    const form = textRef.current?.form;
    if (!form) return;
    const reset = () => {
      const next = String(value ?? defaultValue ?? '');
      setCanonical(next);
      setDraft(calendarInputDisplay(next, type));
      textRef.current?.setCustomValidity('');
    };
    form.addEventListener('reset', reset);
    return () => form.removeEventListener('reset', reset);
  }, [value, defaultValue, type]);
  function attach(node: HTMLInputElement | null) {
    textRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }
  function emit(next: string, event: ChangeEvent<HTMLInputElement>) {
    setCanonical(next);
    if (picker.current) {
      picker.current.value = next;
      onChange?.({ ...event, target: picker.current, currentTarget: picker.current });
    }
  }
  return (
    <span className="relative inline-flex min-w-0 max-w-full items-center">
      <input
        {...props}
        ref={attach}
        type="text"
        value={draft}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        placeholder={props.placeholder ?? hint}
        autoComplete="off"
        className={`${className ?? ''} pr-9`}
        onChange={(event) => {
          const typed = event.target.value;
          setDraft(typed);
          const next = parseCalendarDisplay(typed, type);
          const invalid =
            next === null
              ? `Use ${hint} and a valid calendar date.`
              : next && min != null && next < String(min)
                ? 'Choose a date on or after the minimum.'
                : next && max != null && next > String(max)
                  ? 'Choose a date on or before the maximum.'
                  : '';
          event.target.setCustomValidity(invalid);
          if (!invalid && next !== null) emit(next, event);
        }}
      />
      <input
        type="hidden"
        form={props.form}
        name={readOnly ? name : undefined}
        value={canonical}
        disabled={disabled}
      />
      {!readOnly ? (
        <span className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-[var(--color-ink-muted)]">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M7 2v6M17 2v6M3 11h18" />
          </svg>
          <input
            ref={picker}
            name={name}
            form={props.form}
            type={type}
            value={canonical}
            min={min}
            max={max}
            disabled={disabled}
            tabIndex={-1}
            aria-label={`Choose ${type === 'month' ? 'month' : 'date'}${props['aria-label'] ? ': ' + props['aria-label'] : ''}`}
            className="absolute inset-0 w-full cursor-pointer opacity-0"
            onChange={(event) => {
              const next = event.target.value;
              setDraft(calendarInputDisplay(next, type));
              textRef.current?.setCustomValidity('');
              emit(next, event);
            }}
          />
        </span>
      ) : null}
    </span>
  );
}
