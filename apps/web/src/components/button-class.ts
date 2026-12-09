import { cn } from '@/lib/utils';

/*
 * Kept out of ui.tsx (a client module) so server components can style <Link>s as buttons too.
 */

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'danger' | 'ghost' | 'subtle';
export type ButtonSize = 'sm' | 'md' | 'lg';

/** Button classes, also used for <Link>s that look like buttons. */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cn(
    'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition duration-150 active:scale-[0.98]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white',
    'disabled:pointer-events-none disabled:opacity-55',
    size === 'sm' && 'h-8 px-3.5 text-xs',
    size === 'md' && 'h-10 px-5 text-sm',
    size === 'lg' && 'h-12 px-6 text-[15px]',
    variant === 'primary' && 'bg-coral text-white shadow-coral hover:brightness-105 focus-visible:ring-coral/40',
    variant === 'accent' && 'bg-coral text-white shadow-coral hover:brightness-105 focus-visible:ring-coral/40',
    variant === 'secondary' &&
      'bg-white text-brand-600 ring-1 ring-inset ring-black/[0.08] hover:ring-black/20 hover:bg-white',
    variant === 'subtle' && 'bg-slate-50 text-brand-600 hover:bg-slate-150',
    variant === 'danger' && 'bg-red-600 text-white shadow-xs hover:bg-red-700 focus-visible:ring-red-500/40',
    variant === 'ghost' && 'text-slate-600 hover:bg-black/[0.04] hover:text-brand-600',
    className,
  );
}
