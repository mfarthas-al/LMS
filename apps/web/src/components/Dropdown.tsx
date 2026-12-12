'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { FieldMessage, inputBase, Label } from './ui';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  /** Small grey line under the label, e.g. "O/L subjects". */
  description?: string;
  icon?: ReactNode;
}

/**
 * A styled single-choice dropdown that matches the text fields: same height, border, radius and
 * focus ring, with a white rounded menu, a tick on the chosen item and a sky highlight.
 * Keyboard: ↑ ↓ Home End to move, Enter / Space to choose, Esc to close, letters to jump.
 * Opens upwards when there's no room below.
 */
export function Dropdown<T extends string>({
  label,
  value,
  onChange,
  options,
  placeholder = 'Choose…',
  error,
  hint,
  className,
  disabled,
  hideLabel,
  size = 'md',
  tone = 'light',
  align = 'left',
  placement = 'auto',
  buttonText,
}: {
  label: string;
  value: T | '';
  onChange: (value: T) => void;
  options: DropdownOption<T>[];
  placeholder?: string;
  error?: string;
  hint?: string;
  className?: string;
  disabled?: boolean;
  /** Keep the label for screen readers only (toolbar filters). */
  hideLabel?: boolean;
  /** 'sm': a small inline picker (h-8) whose menu sizes to its content. */
  size?: 'md' | 'sm';
  /** 'dark': on a dark background such as the video controls. */
  tone?: 'light' | 'dark';
  /** Which edge the menu lines up with (for small pickers near the right edge). */
  align?: 'left' | 'right';
  /** 'up' always opens upwards (e.g. a control bar at the bottom of a video). */
  placement?: 'auto' | 'up';
  /** Text on the button instead of the chosen option's label. */
  buttonText?: string;
}) {
  const sm = size === 'sm';
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const selected = options.find((o) => o.value === value);

  // Close on a click outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  // Keep the highlighted option in view.
  useEffect(() => {
    if (open)
      list.current
        ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
        ?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function show() {
    if (disabled) return;
    const rect = button.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setUp(placement === 'up' || (below < 300 && rect.top > below));
    }
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
    requestAnimationFrame(() => list.current?.focus());
  }

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function choose(i: number) {
    const o = options[i];
    if (o) onChange(o.value);
    close();
  }

  function onListKey(e: KeyboardEvent) {
    const last = options.length - 1;
    const keys: Record<string, () => void> = {
      ArrowDown: () => setActive((a) => Math.min(a + 1, last)),
      ArrowUp: () => setActive((a) => Math.max(a - 1, 0)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(active),
      ' ': () => choose(active),
      Escape: () => close(),
      Tab: () => setOpen(false),
    };
    const run = keys[e.key];
    if (run) {
      if (e.key !== 'Tab') e.preventDefault();
      run();
      return;
    }
    // Type to jump: "g" → "Grade 1", "a" → "A/L".
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now();
      typed.current = {
        text: (now - typed.current.at > 700 ? '' : typed.current.text) + e.key.toLowerCase(),
        at: now,
      };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  }

  return (
    <div ref={root} className={cn(!sm && 'space-y-1.5', className)}>
      {hideLabel || sm ? (
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
      ) : (
        <Label htmlFor={id}>{label}</Label>
      )}
      <div className="relative">
        <button
          ref={button}
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          onClick={() => (open ? setOpen(false) : show())}
          onKeyDown={(e) => {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
              e.preventDefault();
              show();
            }
          }}
          title={sm ? label : undefined}
          className={cn(
            tone === 'dark'
              ? 'flex items-center gap-1.5 rounded-lg bg-white/10 px-2 py-1 text-xs font-medium text-white outline-none transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/50'
              : sm
                ? 'flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white pl-2.5 pr-2 text-xs font-medium text-slate-600 outline-none transition hover:border-slate-300 focus-visible:border-brand-600 focus-visible:ring-4 focus-visible:ring-brand-600/10 disabled:opacity-40'
                : cn(
                    inputBase,
                    'flex h-11 items-center gap-2 text-left',
                    error
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10'
                      : 'border-slate-200 hover:border-slate-300',
                  ),
            open && !error && tone === 'light' && 'border-brand-600 ring-4 ring-brand-600/10',
          )}
        >
          {selected?.icon}
          <span className={cn('min-w-0 flex-1 truncate', !selected && !buttonText && 'text-slate-400')}>
            {buttonText ?? selected?.label ?? placeholder}
          </span>
          <ChevronDown
            className={cn(
              'shrink-0 transition-transform duration-200',
              sm || tone === 'dark' ? 'h-3.5 w-3.5' : 'h-4 w-4',
              tone === 'dark' ? 'text-white/70' : 'text-slate-400',
              open && 'rotate-180',
              open && tone === 'light' && 'text-brand-600',
            )}
            aria-hidden
          />
        </button>
        {open && (
          <ul
            ref={list}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={id}
            aria-activedescendant={`${id}-opt-${active}`}
            onKeyDown={onListKey}
            className={cn(
              'scrollbar-thin absolute z-50 max-h-72 overflow-y-auto rounded-2xl bg-white p-1.5 text-left outline-none',
              sm || tone === 'dark'
                ? cn('w-max min-w-full max-w-[16rem]', align === 'right' ? 'right-0' : 'left-0')
                : 'left-0 right-0 min-w-[12rem]',
              'shadow-[0_24px_48px_-16px_rgba(11,47,71,0.28)] ring-1 ring-black/[0.06] animate-pop-in',
              up ? 'bottom-full mb-2' : 'top-full mt-2',
            )}
          >
            {options.map((o, i) => {
              const isSelected = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${id}-opt-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  onPointerMove={() => setActive(i)}
                  onClick={() => choose(i)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-xl transition-colors',
                    sm || tone === 'dark' ? 'px-2.5 py-2 text-sm' : 'px-3 py-2.5 text-[15px]',
                    i === active ? 'bg-[var(--sky)] text-brand-600' : 'text-slate-700',
                    isSelected && 'font-semibold text-brand-600',
                  )}
                >
                  {o.icon}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {o.description && (
                      <span className="block text-xs font-normal text-slate-500">
                        {o.description}
                      </span>
                    )}
                  </span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-coral" aria-hidden />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {!sm && <FieldMessage id={id} error={error} hint={hint} />}
    </div>
  );
}
