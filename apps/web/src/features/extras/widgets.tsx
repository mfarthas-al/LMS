'use client';

import { Bookmark, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

/** "3 hrs 20 mins" from seconds. */
export function formatDuration(seconds: number | null | undefined) {
  if (!seconds) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return [h && `${h} hr${h === 1 ? '' : 's'}`, m && `${m} min${m === 1 ? '' : 's'}`].filter(Boolean).join(' ') || '< 1 min';
}

/** Star rating. Reviews aren't stored yet, so courses show "New" until they have ratings. */
export function Rating({ value, count, className }: { value?: number | null; count?: number; className?: string }) {
  if (!value) {
    return (
      <span className={cn('inline-flex items-center gap-1 text-xs font-medium text-slate-400', className)}>
        <Star className="h-3.5 w-3.5" aria-hidden />
        New
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm font-medium text-slate-700', className)}>
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />
      {value.toFixed(1)}
      {count !== undefined && <span className="text-xs text-slate-400">({count})</span>}
    </span>
  );
}

/** Bookmark toggle for saving a subject (outline, filled when saved — like Instagram's save). Safe inside a link. */
export function SaveButton({ saved, onToggle, className }: { saved: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from saved' : 'Save subject'}
      title={saved ? 'Remove from saved' : 'Save subject'}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-raised ring-1 ring-black/5 backdrop-blur transition hover:scale-105',
        saved ? 'text-brand-600' : 'text-slate-600 hover:text-brand-600',
        className,
      )}
    >
      <Bookmark className={cn('h-[18px] w-[18px]', saved && 'fill-current')} strokeWidth={2} aria-hidden />
    </button>
  );
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Month calendar. `full` shows a large grid (calendar page); otherwise a compact widget. */
export function MonthCalendar({ full }: { full?: boolean }) {
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const isToday = (d: number) => d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  return (
    <div className={cn('surface', full ? 'p-6' : 'p-5')}>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setCursor(new Date(year, month - 1, 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className={cn('font-semibold', full ? 'text-lg' : 'text-[15px]')}>
          {cursor.toLocaleDateString('en-LK', { month: 'long', year: 'numeric' })}
        </p>
        <button
          type="button"
          onClick={() => setCursor(new Date(year, month + 1, 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className={cn('mt-4 grid grid-cols-7 text-center', full ? 'gap-2' : 'gap-1')}>
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            {full ? w : w[0]}
          </span>
        ))}
        {cells.map((d, i) => (
          <span
            key={i}
            className={cn(
              'flex items-center justify-center rounded-full text-sm tabular-nums',
              full ? 'h-14 rounded-xl border border-slate-100 sm:h-20 sm:items-start sm:justify-end sm:p-2' : 'mx-auto h-8 w-8',
              d && isToday(d) && (full ? 'border-brand-300 bg-brand-50 font-semibold text-brand-700' : 'bg-brand-600 font-semibold text-white shadow-glow'),
              d && !isToday(d) && 'text-slate-700',
              !d && 'border-transparent',
            )}
          >
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}
