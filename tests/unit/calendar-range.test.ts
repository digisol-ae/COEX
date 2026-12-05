import { describe, expect, it } from 'vitest';
import { calendarDays, selectRangeDay, shiftDay, shiftMonth } from '@/components/ui/calendar-range';

describe('calendar date ranges', () => {
  it('keeps a first click usable as one date and orders a reverse second click', () => {
    const first = selectRangeDay('', '', '2026-12-15');
    expect(first).toEqual({ from: '2026-12-15', to: '' });
    expect(selectRangeDay(first.from, first.to, '2026-12-05')).toEqual({
      from: '2026-12-05',
      to: '2026-12-15',
    });
    expect(selectRangeDay(first.from, first.to, '2026-12-15')).toEqual({
      from: '2026-12-15',
      to: '2026-12-15',
    });
  });
  it('starts a new selection after a completed range', () => {
    expect(selectRangeDay('2026-12-05', '2026-12-15', '2026-12-20')).toEqual({
      from: '2026-12-20',
      to: '',
    });
  });
  it('shows every leap-year date once with Monday-first alignment', () => {
    const days = calendarDays('2028-02');
    expect(days.slice(0, 2)).toEqual([null, '2028-02-01']);
    expect(days.filter(Boolean)).toHaveLength(29);
    expect(days).toContain('2028-02-29');
    expect(calendarDays('2027-02').filter(Boolean)).toHaveLength(28);
    expect(days.length % 7).toBe(0);
  });
  it('crosses month/year boundaries without host timezone shifts', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29');
  });
});
