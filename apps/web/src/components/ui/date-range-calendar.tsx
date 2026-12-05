'use client';
import { useId, useRef, useState } from 'react';
import { formatDate, formatMonth } from '@coex/shared/core/date-format';
import { officeDate } from '@coex/shared/tasks/office-day';
import { IconButton } from './icon-button';
import { CalendarInput } from './calendar-input';
import { calendarDays, selectRangeDay, shiftDay, shiftMonth } from './calendar-range';

/** A draft day/range becomes a filter only when the person confirms it. */
export function DateRangeCalendar({
  from,
  to,
  onConfirm,
  onClear,
}: {
  from: string;
  to: string;
  onConfirm: (from: string, to: string) => void;
  onClear: () => void;
}) {
  const today = officeDate();
  const [range, setRange] = useState({ from: from || to, to: from && to ? to : '' });
  const [month, setMonth] = useState((from || to || today).slice(0, 7));
  const [hover, setHover] = useState('');
  const grid = useRef<HTMLDivElement>(null);
  const heading = useId();
  const preview = range.from && !range.to && hover ? selectRangeDay(range.from, '', hover) : range;
  const end = preview.to || preview.from;
  const days = calendarDays(month);
  const preset = (from: string, to = from) => {
    setRange({ from, to });
    setMonth(from.slice(0, 7));
    setHover('');
  };
  return (
    <div className="w-[21rem] max-w-[calc(100vw-2rem)] p-2 text-sm">
      <div className="mb-2 flex flex-wrap gap-1 border-b border-[var(--color-line)] pb-2">
        {[
          ['Today', today, today],
          ['Yesterday', shiftDay(today, -1), shiftDay(today, -1)],
          [
            'This month',
            `${today.slice(0, 7)}-01`,
            shiftDay(`${shiftMonth(today.slice(0, 7), 1)}-01`, -1),
          ],
        ].map(([label, start, end]) => (
          <button
            key={label}
            type="button"
            className="min-h-10 rounded px-2 text-xs hover:bg-[var(--color-surface-muted)]"
            onClick={() => preset(start, end)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <IconButton
          icon="previous"
          label="Previous month"
          className="!h-11 !w-11"
          onClick={() => setMonth(shiftMonth(month, -1))}
        />
        <span id={heading} className="sr-only">
          {formatMonth(month)}
        </span>
        <CalendarInput
          type="month"
          aria-label="Calendar month"
          value={month}
          onChange={(event) => {
            if (event.target.value) {
              setMonth(event.target.value);
              setHover('');
            }
          }}
          className="min-h-11 w-36 rounded border border-[var(--color-line)] bg-transparent px-2 text-center font-medium"
        />
        <IconButton
          icon="next"
          label="Next month"
          className="!h-11 !w-11"
          onClick={() => setMonth(shiftMonth(month, 1))}
        />
      </div>
      <div
        className="grid grid-cols-7 text-center text-xs text-[var(--color-ink-muted)]"
        aria-hidden="true"
      >
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => (
          <span key={day} className="py-1">
            {day}
          </span>
        ))}
      </div>
      <div
        ref={grid}
        role="group"
        aria-labelledby={heading}
        className="grid grid-cols-7"
        onPointerLeave={() => setHover('')}
      >
        {days.map((day, index) =>
          day ? (
            <button
              key={day}
              type="button"
              aria-label={formatDate(day)}
              aria-pressed={Boolean(preview.from && day >= preview.from && day <= end)}
              aria-current={day === today ? 'date' : undefined}
              className={`min-h-11 min-w-0 rounded text-center text-sm outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-[var(--color-action)] ${day === preview.from || day === end ? 'bg-[var(--color-ink)] font-semibold text-[var(--color-surface)]' : preview.from && day > preview.from && day < end ? 'bg-[var(--color-surface-muted)] text-[var(--color-ink)]' : 'hover:bg-[var(--color-surface-muted)]'} ${day === today ? 'underline decoration-2 underline-offset-4' : ''}`}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse' && range.from && !range.to) setHover(day);
              }}
              onClick={() => {
                setRange(selectRangeDay(range.from, range.to, day));
                setHover('');
              }}
              onKeyDown={(event) => {
                const offset = (
                  { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 } as Record<
                    string,
                    number
                  >
                )[event.key];
                if (!offset) return;
                event.preventDefault();
                const next = shiftDay(day, offset);
                if (next.slice(0, 7) !== month) setMonth(next.slice(0, 7));
                requestAnimationFrame(() =>
                  grid.current
                    ?.querySelector<HTMLButtonElement>(`button[aria-label="${formatDate(next)}"]`)
                    ?.focus(),
                );
              }}
            >
              {Number(day.slice(-2))}
            </button>
          ) : (
            <span key={`empty-${index}`} />
          ),
        )}
      </div>
      <p
        aria-live="polite"
        className="mt-2 min-h-8 border-t border-[var(--color-line)] pt-2 text-center text-xs text-[var(--color-ink-muted)]"
      >
        {range.from
          ? range.to && range.to !== range.from
            ? `${formatDate(range.from)} → ${formatDate(range.to)}`
            : formatDate(range.from)
          : 'Select one date or a range'}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          className="min-h-11 rounded px-3 text-xs hover:bg-[var(--color-surface-muted)]"
          onClick={onClear}
        >
          Clear
        </button>
        <button
          type="button"
          disabled={!range.from}
          className="min-h-11 rounded bg-[var(--color-ink)] px-4 font-medium text-[var(--color-surface)] disabled:opacity-40"
          onClick={() => onConfirm(range.from, range.to || range.from)}
        >
          Confirm
        </button>
      </div>
    </div>
  );
}
