/** Display formats only. Stored values and date input payloads remain ISO keys. */
export const DISPLAY_TIME_ZONE = 'Asia/Dubai';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
type DateValue = string | Date | null | undefined;

export function formatDate(value: DateValue, timeZone = DISPLAY_TIME_ZONE): string {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-');
    return `${day}-${month}-${year}`;
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const get = (key: string) => parts.find((part) => part.type === key)?.value ?? '';
  return `${get('day')}-${get('month')}-${get('year')}`;
}
export function formatTimestamp(
  value: DateValue,
  timeZone = DISPLAY_TIME_ZONE,
  seconds = false,
): string {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    ...(seconds ? { second: '2-digit' as const } : {}),
    hourCycle: 'h23',
  }).format(date);
  return `${formatDate(date, timeZone)} ${time}`;
}
export function formatMonth(value: DateValue, timeZone = DISPLAY_TIME_ZONE): string {
  if (!value) return '';
  const key = typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) ? value : null;
  if (key)
    return MONTHS[Number(key.slice(5)) - 1]
      ? `${MONTHS[Number(key.slice(5)) - 1]}${key.slice(0, 4)}`
      : '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    month: 'short',
    year: 'numeric',
  }).formatToParts(date);
  return `${parts.find((p) => p.type === 'month')?.value}${parts.find((p) => p.type === 'year')?.value}`;
}
export function formatDateValue(value: unknown): string {
  const text = String(value ?? '');
  return /^\d{4}-\d{2}$/.test(text)
    ? formatMonth(text)
    : /^\d{4}-\d{2}-\d{2}$/.test(text)
      ? formatDate(text)
      : text;
}
