/** Calendar keys use UTC arithmetic so host timezone and daylight-saving cannot move a day. */
export function shiftDay(day: string, amount: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
export function shiftMonth(month: string, amount: number) {
  const date = new Date(`${month}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}
export function calendarDays(month: string): (string | null)[] {
  const first = new Date(`${month}-01T12:00:00Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(`${shiftMonth(month, 1)}-01T12:00:00Z`).getTime() - first.getTime();
  const days = Math.round(count / 86400000);
  return Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, index) =>
    index >= offset && index < offset + days ? shiftDay(`${month}-01`, index - offset) : null,
  );
}
export function selectRangeDay(from: string, to: string, day: string) {
  if (!from || to) return { from: day, to: '' };
  return day < from ? { from: day, to: from } : { from, to: day };
}
