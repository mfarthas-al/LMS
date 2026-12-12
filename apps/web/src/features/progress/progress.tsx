import type { LessonProgressInfo } from '@lms/shared';
import { CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Video length as a clock: "4:05", "1:02:03". */
export function formatClock(seconds: number | null | undefined) {
  if (!seconds || seconds <= 0) return null;
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Thin progress bar. Coral while in progress, green when done. */
export function ProgressBar({
  percent,
  done,
  label,
  className,
}: {
  percent: number;
  done?: boolean;
  /** Read out by screen readers, e.g. "Algebra progress". */
  label: string;
  className?: string;
}) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500', done || value >= 100 ? 'bg-emerald-500' : 'bg-coral-500')}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

/** "Watched" tick or a small percentage, for lesson lists. Nothing when never started. */
export function LessonProgressMark({ progress, className }: { progress: LessonProgressInfo | null; className?: string }) {
  if (!progress) return null;
  if (progress.completed) {
    return (
      <span className={cn('inline-flex items-center gap-1 text-xs font-semibold text-emerald-600', className)}>
        <CheckCircle2 className="h-4 w-4" aria-hidden />
        <span className="sr-only">Watched</span>
      </span>
    );
  }
  if (progress.percent <= 0) return null;
  return <span className={cn('text-xs font-semibold tabular-nums text-coral-600', className)}>{progress.percent}%</span>;
}

/** Completed / total for a list of lessons the student can watch. */
export function countDone(lessons: { progress: LessonProgressInfo | null }[]) {
  return lessons.filter((l) => l.progress?.completed).length;
}
