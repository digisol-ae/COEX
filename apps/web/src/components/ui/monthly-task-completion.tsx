'use client';

import { CalendarInput } from '@/components/ui/calendar-input';
import { Progress } from './progress';

/** A compact informational summary: no decorative card around a single metric. */
export function MonthlyTaskCompletion({
  month,
  completed,
  total,
  onMonthChange,
  onOpenTasks,
}: {
  month: string;
  completed: number;
  total: number;
  onMonthChange: (month: string) => void;
  onOpenTasks: () => void;
}) {
  return (
    <section className="space-y-2" aria-label="Monthly task completion">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <h3 className="text-sm font-semibold">Monthly task completion</h3>
          <button
            type="button"
            aria-label="About monthly task completion"
            data-tooltip="Completed tasks divided by all assigned tasks due in the selected month, within your current scope. Undated tasks are excluded. This shows current completion, not on-time performance."
            className="has-tooltip inline-flex h-7 w-7 items-center justify-center rounded-full text-xs text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
          >
            ⓘ
          </button>
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
          Month
          <CalendarInput
            type="month"
            aria-label="Progress month"
            min="1900-01"
            max="2100-12"
            value={month}
            onChange={(event) => {
              if (event.target.value) onMonthChange(event.target.value);
            }}
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1.5 text-sm text-[var(--color-ink)]"
          />
        </label>
      </div>
      {total ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            className="text-sm underline underline-offset-4"
            onClick={onOpenTasks}
          >
            {completed}/{total} completed
          </button>
          <Progress
            percent={(completed / total) * 100}
            label="Completion of assigned tasks due in the selected month"
            className="w-40"
          />
        </div>
      ) : (
        <p className="text-sm text-[var(--color-ink-muted)]">No assigned tasks due this month.</p>
      )}
    </section>
  );
}
