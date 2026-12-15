'use client';

/**
 * Design-system primitives. Every page builds on these, so colours, spacing, radius, focus
 * rings and states stay consistent. Tokens live in tailwind.config.ts.
 */

import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Info,
  Search,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { useId, useState } from 'react';
import { cn } from '@/lib/utils';

/* ───────────────────────── Buttons ───────────────────────── */

import { buttonClass, type ButtonSize, type ButtonVariant } from './button-class';

export { buttonClass };

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: LucideIcon;
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon: Icon,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button disabled={disabled || loading} className={buttonClass(variant, size, className)} {...props}>
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      ) : (
        Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />
      )}
      {children}
    </button>
  );
}

/* ───────────────────────── Surfaces ───────────────────────── */

export function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div className={cn('surface', padded && 'p-6 sm:p-8', className)}>
      {children}
    </div>
  );
}

/** Card with a header row (title, optional description and actions) and a body. */
export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('surface', className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.05] px-6 py-5 sm:px-7">
        <div className="min-w-0">
          <h2 className="text-lg">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className={cn('px-6 py-5 sm:px-7', bodyClassName)}>{children}</div>
    </section>
  );
}

/** Page title block used at the top of every signed-in page. */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <div className="mb-8">
      {back && <div className="mb-4">{back}</div>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
          <h1 className="text-[2rem] leading-[1.08] sm:text-[2.6rem]">{title}</h1>
          {description && <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Small heading for a group of content that isn't inside a card. */
export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-xl">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}

/** Key number with a small accent icon. Neutral surface; colour is reserved for the icon. */
const STAT_TONES = {
  brand: { tile: 'bg-white', bar: 'bg-coral', value: 'text-brand-600', icon: 'bg-brand-600 text-white' },
  amber: { tile: 'bg-[var(--sky-2)]', bar: 'bg-amber-500', value: 'text-brand-600', icon: 'bg-white text-amber-600' },
  green: { tile: 'bg-white', bar: 'bg-emerald-500', value: 'text-brand-600', icon: 'bg-emerald-50 text-emerald-600' },
  slate: { tile: 'bg-[var(--coral-soft)]', bar: 'bg-coral', value: 'text-coral-700', icon: 'bg-white text-coral' },
} as const;

/** Tinted statistic tile: label top-left, coloured accent bar and large value at the bottom. */
export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'brand',
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  hint?: ReactNode;
  tone?: keyof typeof STAT_TONES;
}) {
  const t = STAT_TONES[tone];
  return (
    <div className={cn('flex min-h-[9.5rem] flex-col rounded-3xl p-6 ring-1 ring-inset ring-black/[0.05] transition hover:-translate-y-0.5', t.tile)}>
      <div className="flex items-start justify-between gap-3">
        <p className="max-w-[9rem] text-sm font-medium leading-snug text-slate-600">{label}</p>
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', t.icon)}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <span className={cn('h-6 w-1 rounded-full', t.bar)} aria-hidden />
        <p className={cn('text-[2.6rem] font-bold leading-none tracking-[-0.035em] tabular-nums', t.value)}>{value}</p>
      </div>
      {hint && <p className="mt-2 text-right text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[0.05]',
        className,
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--coral-soft)] text-coral">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-4 text-lg font-bold tracking-tight text-brand-600">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ───────────────────────── Form fields ───────────────────────── */

export const inputBase = cn(
  'block w-full rounded-xl border bg-white px-3.5 text-[15px] text-slate-900 outline-none transition',
  'placeholder:text-slate-400 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/10',
  'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
);

export function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error)
    return (
      <p id={`${id}-error`} className="flex items-center gap-1.5 text-sm text-red-600">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {error}
      </p>
    );
  if (hint)
    return (
      <p id={`${id}-hint`} className="text-sm text-slate-500">
        {hint}
      </p>
    );
  return null;
}

export function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
      {children}
    </label>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  icon?: LucideIcon;
};

export function Field({ label, error, hint, className, icon: Icon, ...props }: FieldProps) {
  const id = useId();
  // Password boxes get an eye button, so students on phones can check what they typed.
  const isPassword = props.type === 'password';
  const [shown, setShown] = useState(false);
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
        )}
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={cn(
            inputBase,
            'h-11',
            Icon && 'pl-9',
            isPassword && 'pr-11',
            error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200',
          )}
          {...props}
          type={isPassword && shown ? 'text' : props.type}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            aria-pressed={shown}
            className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            {shown ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </div>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string };

export function Select({ label, className, children, error, hint, ...props }: SelectProps) {
  const id = useId();
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(
          inputBase,
          'h-11 appearance-none bg-[length:16px] bg-[right_0.65rem_center] bg-no-repeat pr-9',
          error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200',
          "bg-[url(\"data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpath d='m6 9 6 6 6-6'/%3e%3c/svg%3e\")]",
        )}
        {...props}
      >
        {children}
      </select>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string };

export function TextArea({ label, error, hint, className, ...props }: TextAreaProps) {
  const id = useId();
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(
          inputBase,
          'min-h-28 py-2.5 leading-relaxed',
          error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200',
        )}
        {...props}
      />
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

export function Checkbox({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 accent-brand-600"
      />
      <label htmlFor={id} className="cursor-pointer text-sm">
        <span className="font-medium text-slate-900">{label}</span>
        {hint && <span className="mt-0.5 block text-slate-500">{hint}</span>}
      </label>
    </div>
  );
}

/* ───────────────────────── Feedback ───────────────────────── */

const ALERT_ICON = { error: AlertCircle, success: CheckCircle2, info: Info, warning: TriangleAlert };

export function Alert({
  kind = 'error',
  children,
}: {
  kind?: 'error' | 'success' | 'info' | 'warning';
  children: ReactNode;
}) {
  if (!children) return null;
  const Icon = ALERT_ICON[kind];
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex gap-2.5 rounded-2xl border px-4 py-3 text-sm leading-relaxed',
        kind === 'error' && 'border-red-200 bg-red-50 text-red-800',
        kind === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-800',
        kind === 'info' && 'border-brand-100 bg-white text-brand-700',
        kind === 'warning' && 'border-amber-200 bg-amber-50 text-amber-900',
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 h-4 w-4 shrink-0',
          kind === 'error' && 'text-red-600',
          kind === 'success' && 'text-emerald-600',
          kind === 'info' && 'text-coral',
          kind === 'warning' && 'text-amber-600',
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Spinner({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div
      className={cn('flex min-h-[40vh] items-center justify-center gap-3 text-sm text-slate-500', className)}
      role="status"
    >
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-coral" aria-hidden />
      {label}
    </div>
  );
}

/** Grey placeholder block shown while content loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-slate-150', className)} aria-hidden />;
}

/** Loading placeholder for a grid of course cards. */
export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="surface overflow-hidden">
          <Skeleton className="aspect-[16/9] rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

type BadgeTone = 'slate' | 'green' | 'amber' | 'indigo' | 'brand' | 'red' | 'blue';

export function Badge({ tone = 'slate', dot, children }: { tone?: BadgeTone; dot?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
        tone === 'slate' && 'border-black/[0.06] bg-slate-50 text-slate-700',
        tone === 'green' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
        tone === 'amber' && 'border-amber-200 bg-amber-50 text-amber-800',
        (tone === 'indigo' || tone === 'brand') && 'border-brand-200 bg-brand-50 text-brand-700',
        tone === 'red' && 'border-red-200 bg-red-50 text-red-700',
        tone === 'blue' && 'border-brand-100 bg-brand-50 text-brand-700',
      )}
    >
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            tone === 'slate' && 'bg-slate-400',
            tone === 'green' && 'bg-emerald-500',
            tone === 'amber' && 'bg-amber-500',
            (tone === 'indigo' || tone === 'brand') && 'bg-brand-500',
            tone === 'red' && 'bg-red-500',
            tone === 'blue' && 'bg-sky-500',
          )}
          aria-hidden
        />
      )}
      {children}
    </span>
  );
}

/** Circle with initials, e.g. for the signed-in user or a teacher. */
export function Avatar({ name, size = 'md', className }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?';
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-brand-600 font-bold text-white',
        size === 'sm' && 'h-7 w-7 text-[11px]',
        size === 'md' && 'h-9 w-9 text-xs',
        size === 'lg' && 'h-12 w-12 text-sm',
        className,
      )}
      aria-hidden
    >
      {initials}
    </span>
  );
}

/** Previous / next pager. */
export function Pagination({
  page,
  pages,
  onChange,
  total,
  noun = 'items',
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  total?: number;
  noun?: string;
}) {
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center justify-between gap-3 pt-2 text-sm" aria-label="Pagination">
      <span className="text-slate-500">
        Page <span className="font-medium text-slate-900">{page}</span> of {pages}
        {total !== undefined && <span className="hidden sm:inline"> · {total.toLocaleString()} {noun}</span>}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Button>
      </div>
    </nav>
  );
}

/* ───────────────────────── Tables ───────────────────────── */

/** Scrollable table wrapper with consistent header, borders and row hover. */
export function Table({
  children,
  className,
  tableClassName = 'min-w-[40rem]',
}: {
  children: ReactNode;
  className?: string;
  tableClassName?: string;
}) {
  return (
    <div className={cn('surface overflow-hidden', className)}>
      <div className="scrollbar-thin overflow-x-auto">
        <table className={cn('w-full text-left text-sm', tableClassName)}>{children}</table>
      </div>
    </div>
  );
}

export const tableHeadClass =
  'border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-[0.06em] text-slate-500 [&_th]:px-4 [&_th]:py-3 [&_th]:font-semibold';
export const tableRowClass = 'border-b border-slate-200/70 transition-colors last:border-0 hover:bg-slate-50/70 [&_td]:px-4 [&_td]:py-3.5';

/* ───────────────────────── Toolbars & filters ───────────────────────── */

/** Light container for a list's search box and filters. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'relative z-20 mb-6 flex flex-col gap-3 rounded-full bg-white p-2 ring-1 ring-black/[0.05] max-sm:rounded-3xl sm:flex-row sm:flex-wrap sm:items-center sm:justify-between',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Search box with an icon and a clear button. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label = 'Search',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  return (
    <label className={cn('relative block w-full sm:max-w-sm', className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-full border-0 bg-slate-50 pl-10 pr-9 text-[15px] outline-none ring-1 ring-black/[0.04] transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-600/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Clear search"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </label>
  );
}

/** Segmented control for a small set of mutually exclusive filters. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('scrollbar-thin flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-200/60 p-1', className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition',
              active ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 text-xs tabular-nums',
                  active ? 'bg-brand-50 text-brand-700' : 'bg-slate-200 text-slate-600',
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Generic page placeholder for route-level loading states. */
export function PageSkeleton() {
  return (
    <div className="animate-fade-in" role="status" aria-label="Loading">
      <div className="mb-8 space-y-2.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[7.5rem] rounded-2xl" />
        ))}
      </div>
      <Skeleton className="mt-8 h-72 rounded-2xl" />
    </div>
  );
}
