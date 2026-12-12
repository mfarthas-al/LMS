/**
 * Watched parts of a video, as sorted, non-overlapping [from, to] second ranges.
 * Only parts that were actually played are added, so skipping to the end never counts.
 */
export type WatchRange = [number, number];

/** Highest playback speed the player offers; credit can't grow faster than this. */
export const MAX_SPEED = 2;
/** Allowance for timer jitter between heartbeats, in seconds. */
const SLACK_SECONDS = 3;

/** Parses the stored JSON defensively (bad rows count as nothing watched). */
export function readRanges(value: unknown): WatchRange[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (r): r is WatchRange =>
      Array.isArray(r) && r.length === 2 && typeof r[0] === 'number' && typeof r[1] === 'number' && r[1] >= r[0],
  );
}

/** Adds ranges, clamps them to the video and merges overlaps. Seconds are rounded to whole numbers. */
export function mergeRanges(existing: WatchRange[], added: WatchRange[], durationSeconds: number | null): WatchRange[] {
  const limit = durationSeconds && durationSeconds > 0 ? durationSeconds : Infinity;
  const all = [...existing, ...added]
    .map(([a, b]) => [Math.max(0, Math.round(a)), Math.min(limit, Math.round(b))] as WatchRange)
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const out: WatchRange[] = [];
  for (const r of all) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

export function totalSeconds(ranges: WatchRange[]): number {
  return ranges.reduce((n, [a, b]) => n + (b - a), 0);
}

/**
 * Most new watched seconds believable since the last report: real time elapsed times the top
 * playback speed, plus a little slack. Stops a script from claiming a whole video in one request.
 */
export function maxGain(elapsedMs: number): number {
  return (Math.max(0, elapsedMs) / 1000) * MAX_SPEED + SLACK_SECONDS;
}

/** 0-100, whole numbers; 0 when the length isn't known. */
export function percentWatched(watchedSeconds: number, durationSeconds: number | null): number {
  if (!durationSeconds || durationSeconds <= 0) return 0;
  return Math.min(100, Math.round((watchedSeconds / durationSeconds) * 100));
}
