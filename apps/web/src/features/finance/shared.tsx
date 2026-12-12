'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Dropdown } from '@/components/Dropdown';
import { Field } from '@/components/ui';
import { cn } from '@/lib/utils';

/* ───────────────────────── Money & dates ───────────────────────── */

/** "Rs. 12,500" / "−Rs. 500" / "Rs. 0" (unlike formatLkr, zero is a number here, not "Free"). */
export function rs(cents: number): string {
  const r = Math.abs(cents) / 100;
  const text = r.toLocaleString('en-LK', { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 });
  return `${cents < 0 ? '−' : ''}Rs. ${text}`;
}

/** Short axis money: "Rs. 950", "Rs. 12K", "Rs. 1.2M". */
export function rsShort(cents: number): string {
  const r = cents / 100;
  if (Math.abs(r) >= 1_000_000) return `Rs. ${trim(r / 1_000_000)}M`;
  if (Math.abs(r) >= 1_000) return `Rs. ${trim(r / 1_000)}K`;
  return `Rs. ${Math.round(r)}`;
}
const trim = (n: number) => (Math.round(n * 10) / 10).toString();

/** Today in Sri Lanka, yyyy-mm-dd. */
export function today(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
}

/** "2026-07" → "Jul 26". */
export function monthLabel(month: string, long = false): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-LK', {
    month: long ? 'long' : 'short',
    year: long ? 'numeric' : '2-digit',
    timeZone: 'UTC',
  });
}

/** "2026-12-01" → "1 Dec 2026". */
export function dayLabel(day: string | null): string {
  if (!day) return '—';
  const [y, m, d] = day.slice(0, 10).split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-LK', { dateStyle: 'medium', timeZone: 'UTC' });
}

/* ───────────────────────── Date range ───────────────────────── */

export type RangePreset = 'this_month' | 'last_month' | 'last_3' | 'this_year' | 'all' | 'custom';
export type Range = { preset: RangePreset; from?: string; to?: string };

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'last_3', label: 'Last 3 months' },
  { value: 'this_year', label: 'This year' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom dates' },
];

/** The from/to days a range sends to the API (undefined = open end). */
export function rangeDays(range: Range): { from?: string; to?: string } {
  const t = today();
  const [y, m] = t.split('-').map(Number) as [number, number];
  const first = (yy: number, mm: number) => {
    const d = new Date(Date.UTC(yy, mm - 1, 1));
    return d.toISOString().slice(0, 10);
  };
  const last = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
  switch (range.preset) {
    case 'this_month':
      return { from: first(y, m), to: t };
    case 'last_month':
      return { from: first(y, m - 1), to: last(y, m - 1) };
    case 'last_3':
      return { from: first(y, m - 2), to: t };
    case 'this_year':
      return { from: `${y}-01-01`, to: t };
    case 'all':
      return {};
    case 'custom':
      return { from: range.from || undefined, to: range.to || undefined };
  }
}

/** Words for a range, e.g. for a statement heading. */
export function rangeText(from: string | null | undefined, to: string | null | undefined): string {
  if (!from && !to) return 'All time';
  if (from && to) return `${dayLabel(from)} – ${dayLabel(to)}`;
  return from ? `From ${dayLabel(from)}` : `Up to ${dayLabel(to!)}`;
}

/** Preset dropdown, plus two date boxes for custom dates. */
export function RangePicker({ value, onChange, className }: { value: Range; onChange: (r: Range) => void; className?: string }) {
  return (
    <div className={cn('relative z-20 flex flex-col gap-2 sm:flex-row sm:items-center', className)}>
      <Dropdown
        label="Period"
        hideLabel
        className="sm:w-48"
        value={value.preset}
        onChange={(p) => onChange(p === 'custom' ? { preset: p, ...rangeDays(value) } : { preset: p })}
        options={PRESETS}
      />
      {value.preset === 'custom' && (
        <div className="flex items-center gap-2">
          <DateBox label="From" value={value.from ?? ''} max={value.to || today()} onChange={(from) => onChange({ ...value, from })} />
          <span className="text-slate-400" aria-hidden>
            –
          </span>
          <DateBox label="To" value={value.to ?? ''} min={value.from} max={today()} onChange={(to) => onChange({ ...value, to })} />
        </div>
      )}
    </div>
  );
}

function DateBox({ label, value, onChange, min, max }: { label: string; value: string; onChange: (v: string) => void; min?: string; max?: string }) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-full bg-slate-50 px-3.5 text-sm text-slate-900 outline-none ring-1 ring-black/[0.06] focus:ring-2 focus:ring-brand-600/30"
      />
    </label>
  );
}

/* ───────────────────────── CSV ───────────────────────── */

type Cell = string | number | null | undefined;

/** Builds a CSV that opens cleanly in Excel (BOM, quoted text, no formula injection). */
export function toCsv(header: string[], rows: Cell[][]): string {
  const cell = (v: Cell) => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'number') return String(v);
    // Text that a spreadsheet would run as a formula gets a leading apostrophe.
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

export function downloadCsv(filename: string, header: string[], rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(header, rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Cents as a plain rupee number for spreadsheets. */
export const csvRupees = (cents: number | null | undefined) => (cents === null || cents === undefined ? null : cents / 100);

/* ───────────────────────── Monthly chart ───────────────────────── */

/** Two series, checked for colour-blind separation against white (brand-400, coral-600). */
export const SERIES_COLORS = ['#3F8EC0', '#F0503E'] as const;

/**
 * Paired columns per month with a legend, hover tooltip and a screen-reader table.
 * Values below zero are drawn as zero (they're not expected for these series).
 */
export function MonthlyColumns({
  title,
  months,
  series,
}: {
  title: string;
  months: string[];
  series: [{ label: string; values: number[] }, { label: string; values: number[] }];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const ticks = niceTicks(max);
  const top = ticks.at(-1)!;
  const id = useId();

  return (
    <figure className="surface p-5 sm:p-6" aria-labelledby={`${id}-t`}>
      <figcaption className="flex flex-wrap items-center justify-between gap-3">
        <p id={`${id}-t`} className="font-bold text-brand-600">
          {title}
        </p>
        <ul className="flex flex-wrap gap-4 text-xs text-slate-600">
          {series.map((s, i) => (
            <li key={s.label} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES_COLORS[i] }} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
      </figcaption>

      <div className="relative mt-5 h-52" aria-hidden>
        {/* gridlines + y labels */}
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="w-14 shrink-0 -translate-y-1/2 text-right text-[11px] tabular-nums text-slate-500">{rsShort(t)}</span>
            <span className="h-px flex-1 -translate-y-1/2 bg-slate-200/80" />
          </div>
        ))}
        <div className="absolute inset-y-0 left-16 right-0 flex items-end">
          {months.map((m, mi) => (
            <div
              key={m}
              className="relative flex h-full flex-1 items-end justify-center gap-[2px]"
              onMouseEnter={() => setHover(mi)}
              onMouseLeave={() => setHover(null)}
            >
              {hover === mi && <div className="absolute inset-y-0 inset-x-1 rounded-lg bg-slate-100/70" />}
              {series.map((s, si) => (
                <div
                  key={s.label}
                  className="relative w-full max-w-[22px] rounded-t-[4px]"
                  style={{ height: `${(Math.max(0, s.values[mi] ?? 0) / top) * 100}%`, background: SERIES_COLORS[si] }}
                />
              ))}
              {hover === mi && (
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 w-max -translate-x-1/2 rounded-xl bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-black/[0.08]">
                  <p className="font-semibold text-slate-900">{monthLabel(m, true)}</p>
                  {series.map((s, si) => (
                    <p key={s.label} className="mt-0.5 flex items-center gap-1.5 text-slate-600">
                      <span className="h-2 w-2 rounded-sm" style={{ background: SERIES_COLORS[si] }} />
                      {s.label}: <span className="font-semibold tabular-nums text-slate-900">{rs(s.values[mi] ?? 0)}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="ml-16 mt-2 flex" aria-hidden>
        {months.map((m) => (
          <span key={m} className="flex-1 text-center text-[11px] text-slate-500">
            {monthLabel(m)}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Month</th>
            {series.map((s) => (
              <th key={s.label}>{s.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {months.map((m, mi) => (
            <tr key={m}>
              <td>{monthLabel(m, true)}</td>
              {series.map((s) => (
                <td key={s.label}>{rs(s.values[mi] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** 3–5 round gridline values from 0 up to at least max. */
function niceTicks(max: number): number[] {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let v = 0; v < max + step; v += step) {
    out.push(v);
    if (v >= max) break;
  }
  return out;
}

/* ───────────────────────── Dialog ───────────────────────── */

/**
 * Centred dialog with a dimmed backdrop; Escape or the close button dismisses it.
 * Rendered into <body> so it sits above the app's top bar and sidebar.
 */
export function Dialog({
  title,
  description,
  onClose,
  children,
  wide,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button[data-autofocus]')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={cn('max-h-[92vh] w-full overflow-y-auto rounded-3xl bg-white p-6 shadow-xl', wide ? 'max-w-2xl' : 'max-w-lg')}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={id} className="text-xl font-bold tracking-tight text-brand-600">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Rupee amount box (sends the typed text; the API turns it into cents). */
export function AmountField(props: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; allowNegative?: boolean }) {
  return (
    <Field
      label={props.label}
      inputMode="decimal"
      placeholder={props.allowNegative ? 'e.g. -2500 or 2500' : 'e.g. 25000'}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      error={props.error}
      hint={props.hint}
    />
  );
}
