import { LEVEL_LABEL, STREAM_LABEL, type Announcement, type Level, type Stream } from '@lms/shared';

/** "Sat 14 Dec · 7:00 pm" in Sri Lanka time. */
export function seminarWhen(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-LK', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Colombo' });
  const time = d.toLocaleTimeString('en-LK', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Colombo' });
  return `${day} · ${time}`;
}

/** "Today", "Tomorrow", "In 3 days", or nothing when further away or past. */
export function seminarSoon(iso: string, now = new Date()): string | null {
  const key = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
  const days = Math.round((Date.parse(key(new Date(iso))) - Date.parse(key(now))) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1 && days <= 6) return `In ${days} days`;
  return null;
}

/** "Everyone", "O/L students", "A/L students", "A/L Physical Science". */
export function audienceLabel(level: Level | null, stream: Stream | null): string {
  if (!level) return 'Everyone';
  if (level === 'AL' && stream) return `A/L ${STREAM_LABEL[stream]}`;
  return `${LEVEL_LABEL[level]} students`;
}

/** Audience options for the form, encoded as "", "G7", "OL", "AL", "AL:PHYSICAL_SCIENCE". */
export function audienceOptions(): { value: string; label: string }[] {
  return [
    { value: '', label: 'Everyone' },
    ...(['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9'] as const).map((g) => ({ value: g, label: `${LEVEL_LABEL[g]} students` })),
    { value: 'OL', label: 'O/L students (grades 10-11)' },
    { value: 'AL', label: 'A/L students (all streams)' },
    ...(Object.keys(STREAM_LABEL) as Stream[]).map((s) => ({ value: `AL:${s}`, label: `A/L ${STREAM_LABEL[s]} only` })),
  ];
}

export function encodeAudience(a: Pick<Announcement, 'audienceLevel' | 'audienceStream'>): string {
  if (!a.audienceLevel) return '';
  return a.audienceStream ? `AL:${a.audienceStream}` : a.audienceLevel;
}

export function decodeAudience(v: string): { audienceLevel: Level | null; audienceStream: Stream | null } {
  if (!v) return { audienceLevel: null, audienceStream: null };
  const [level, stream] = v.split(':') as [Level, Stream | undefined];
  return { audienceLevel: level, audienceStream: stream ?? null };
}

/** Split an ISO time into local "YYYY-MM-DD" and "HH:MM" (Sri Lanka) for date/time inputs. */
export function toDateTimeInputs(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: '', time: '' };
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Colombo' });
  return { date, time };
}

/** Sri Lanka local date + time (UTC+05:30, no daylight saving) → ISO string. */
export function fromDateTimeInputs(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}

/** "YYYY-MM-DD" of an ISO time in Sri Lanka, for matching calendar days. */
export function colomboDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
}
