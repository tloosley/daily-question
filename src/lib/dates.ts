// Every date in the app is a YYYY-MM-DD string for the calendar day in London. Arithmetic is done
// in UTC, where days are always 24 hours long, so clock changes cannot shift a date.

const DAY_MS = 86_400_000;

const london = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The date in London at a given moment, wherever the device is. */
export function londonDate(now: Date = new Date()): string {
  const parts = Object.fromEntries(london.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

const toMs = (date: string) => Date.parse(`${date}T00:00:00Z`);
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function isDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(toMs(value)) &&
    fromMs(toMs(value)) === value
  );
}

export function addDays(date: string, days: number): string {
  return fromMs(toMs(date) + days * DAY_MS);
}

/** Whole days from one date to another. Negative if `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

/** Every date from `from` to `to`, both included. Empty if they are the wrong way round. */
export function dateRange(from: string, to: string): string[] {
  const length = Math.max(0, daysBetween(from, to) + 1);
  return Array.from({ length }, (_, i) => addDays(from, i));
}

/** The same day some months earlier, or the last day of that month if it is shorter. */
export function monthsBefore(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(year, month - months, 0)).getUTCDate();
  return fromMs(Date.UTC(year, month - 1 - months, Math.min(day, lastDay)));
}

/** Whether a yearly MM-DD date falls on this day. 29 February moves to the 28th in other years. */
export function fallsOn(monthDay: string, date: string): boolean {
  const year = Number(date.slice(0, 4));
  const isLeap = isDate(`${year}-02-29`);
  return date.slice(5) === (monthDay === '02-29' && !isLeap ? '02-28' : monthDay);
}

export function formatDate(date: string, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    ...(style === 'long' ? { weekday: 'long' } : { year: 'numeric' }),
  }).format(toMs(date));
}
