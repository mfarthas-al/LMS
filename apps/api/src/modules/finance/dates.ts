/** Reports use Sri Lanka calendar days and months (UTC+05:30, no daylight saving). */
const OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight in Colombo at the start of a yyyy-mm-dd day. */
export function dayStart(day: string): Date {
  return new Date(`${day}T00:00:00+05:30`);
}

/** yyyy-mm-dd of a moment, in Colombo. */
export function dayKey(d: Date): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** yyyy-mm of a moment, in Colombo. */
export function monthKey(d: Date): string {
  return dayKey(d).slice(0, 7);
}

/** Prisma date filter for an inclusive day range; undefined when the range is open on both ends. */
export function rangeFilter(range: { from?: string | null; to?: string | null }): { gte?: Date; lt?: Date } | undefined {
  if (!range.from && !range.to) return undefined;
  return {
    ...(range.from ? { gte: dayStart(range.from) } : {}),
    ...(range.to ? { lt: new Date(dayStart(range.to).getTime() + DAY_MS) } : {}),
  };
}

/** The months a trend chart shows: the range's months (at most 24), or the last 6 when there's no start. */
export function chartMonths(range: { from?: string | null; to?: string | null }, now = new Date()): string[] {
  const end = range.to ? range.to.slice(0, 7) : monthKey(now);
  const start = range.from ? range.from.slice(0, 7) : shiftMonth(end, -5);
  const out: string[] = [];
  for (let m = start; m <= end; m = shiftMonth(m, 1)) out.push(m);
  return out.slice(-24);
}

/** "2026-07" moved by n months. */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Colombo midnight on the first day of a month. */
export function monthStart(month: string): Date {
  return dayStart(`${month}-01`);
}
