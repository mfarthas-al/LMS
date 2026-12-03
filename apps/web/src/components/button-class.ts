import { cn } from '@/lib/utils';

/*
 * Kept out of ui.tsx (a client module) so server components can style <Link>s as buttons too.
 */

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'subtle';
export type ButtonSize = 'sm' | 'md' | 'lg';

/** Button classes, also used for <Link>s that look like buttons. */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cn(
    'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors duration-150',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white',
    'disabled:pointer-events-none disabled:opacity-55',
    size === 'sm' && 'h-8 px-3 text-xs',
    size === 'md' && 'h-10 px-4 text-sm',
    size === 'lg' && 'h-11 px-5 text-sm',
    variant === 'primary' && 'bg-brand-gradient text-white shadow-glow hover:brightness-110 active:brightness-95 transition',
    variant === 'secondary' &&
      'border border-slate-200 bg-white text-slate-900 shadow-xs hover:border-slate-300 hover:bg-slate-50',
    variant === 'subtle' && 'bg-slate-100 text-slate-900 hover:bg-slate-150',
    variant === 'danger' && 'bg-red-600 text-white shadow-xs hover:bg-red-700 focus-visible:ring-red-500/40',
    variant === 'ghost' && 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    className,
  );
}
