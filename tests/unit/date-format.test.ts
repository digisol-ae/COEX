import { expect, it } from 'vitest';
import { formatDate, formatMonth, formatTimestamp } from '@coex/shared/core/date-format';
import { calendarInputDisplay, parseCalendarDisplay } from '@coex/shared/core/date-input';
it('formats calendar keys without timezone shifts and timestamps in the office zone', () => {
  expect(formatDate('2026-01-02')).toBe('02-01-2026');
  expect(formatTimestamp('2026-12-03T21:05:00Z')).toBe('04-12-2026 01:05');
  expect(formatTimestamp('2026-12-03T21:05:00Z', 'UTC', true)).toBe('03-12-2026 21:05:00');
  expect(formatDate(null)).toBe('');
  expect(formatDate('invalid')).toBe('');
});
it('formats month-only periods without dates or spaces', () => {
  expect(formatMonth('2026-01')).toBe('Jan2026');
  expect(formatMonth('2026-02')).toBe('Feb2026');
  expect(formatMonth('2026-12')).toBe('Dec2026');
});
it('round trips displayed dates, months and local datetimes without changing form payloads', () => {
  for (const [type, iso, shown] of [
    ['date', '2026-12-04', '04-12-2026'],
    ['month', '2026-01', 'Jan2026'],
    ['datetime-local', '2026-12-04T17:30', '04-12-2026 17:30'],
  ] as const) {
    expect(calendarInputDisplay(iso, type)).toBe(shown);
    expect(parseCalendarDisplay(shown, type)).toBe(iso);
  }
});
it('rejects impossible and ambiguous dates instead of silently shifting payroll or deadlines', () => {
  expect(parseCalendarDisplay('31-02-2026', 'date')).toBeNull();
  expect(parseCalendarDisplay('29-02-2028', 'date')).toBe('2028-02-29');
  expect(parseCalendarDisplay('01-02-2026 24:00', 'datetime-local')).toBeNull();
  expect(parseCalendarDisplay('2026-12-04', 'date')).toBeNull();
  expect(parseCalendarDisplay('January2026', 'month')).toBeNull();
  expect(parseCalendarDisplay('', 'date')).toBe('');
});
