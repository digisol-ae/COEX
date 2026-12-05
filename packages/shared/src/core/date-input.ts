import { formatDate, formatMonth } from './date-format';
export type CalendarInputType = 'date' | 'month' | 'datetime-local';
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function calendarInputDisplay(value: string, type: CalendarInputType): string {
  if (!value) return '';
  if (type === 'month') return formatMonth(value);
  const [day, time] = value.split('T');
  return formatDate(day) + (type === 'datetime-local' && time ? ` ${time.slice(0, 5)}` : '');
}
/** Invalid drafts never become a different date or a submitted machine value. */
export function parseCalendarDisplay(text: string, type: CalendarInputType): string | null {
  if (!text.trim()) return '';
  if (type === 'month') {
    const match = /^([a-z]{3})(\d{4})$/i.exec(text.trim());
    if (!match) return null;
    const month = months.findIndex((name) => name.toLowerCase() === match[1].toLowerCase()) + 1;
    return month && +match[2] > 0 ? `${match[2]}-${String(month).padStart(2, '0')}` : null;
  }
  const match = /^(\d{2})-(\d{2})-(\d{4})(?: (\d{2}):(\d{2}))?$/.exec(text.trim());
  if (!match || (type === 'datetime-local') !== Boolean(match[4])) return null;
  const day = `${match[3]}-${match[2]}-${match[1]}`;
  const parsed = new Date(`${day}T12:00:00Z`);
  if (
    +match[3] < 1 ||
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== day
  )
    return null;
  if (type === 'date') return day;
  return +match[4] <= 23 && +match[5] <= 59 ? `${day}T${match[4]}:${match[5]}` : null;
}
