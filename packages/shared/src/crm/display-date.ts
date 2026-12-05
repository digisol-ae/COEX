import { formatDate, formatTimestamp } from '../core/date-format';
export function displayDate(value: string) {
  return formatDate(value);
}
export function displayTimestamp(value: string | Date, timeZone = 'UTC') {
  return formatTimestamp(value, timeZone, true);
}
