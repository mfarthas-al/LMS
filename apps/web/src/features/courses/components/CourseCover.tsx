import { cn } from '@/lib/utils';

/**
 * Generated course thumbnail. Courses don't have an uploaded image yet, so each course gets a
 * consistent cover from a small, muted palette chosen by its subject (falling back to its id).
 * Same subject → same tone, which also helps students scan the catalogue.
 * Replace with the real thumbnail once courses support one.
 */
const TONES = [
  { bg: '#E8EEFC', ink: '#1D4ED8', line: '#BCD0FB' }, // royal blue
  { bg: '#E9EEF5', ink: '#334155', line: '#C8D2DF' }, // slate
  { bg: '#E3F1EF', ink: '#0F766E', line: '#B5DAD4' }, // muted teal
  { bg: '#ECEBF9', ink: '#4338CA', line: '#CBC8F1' }, // muted indigo
  { bg: '#E4EFF7', ink: '#0369A1', line: '#B8D6EB' }, // steel blue
  { bg: '#F4EEE3', ink: '#9A5B13', line: '#E3D3B8' }, // muted amber
] as const;

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function CourseCover({
  id,
  title,
  subject,
  grade,
  className,
  size = 'md',
}: {
  id: string;
  title: string;
  subject: string | null;
  grade: string | null;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const tone = TONES[hash((subject ?? id).toLowerCase()) % TONES.length]!;
  const label = subject || title;
  const monogram = label
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

  return (
    <div
      className={cn('relative isolate overflow-hidden', className)}
      style={{ backgroundColor: tone.bg }}
      aria-hidden
    >
      {/* Concentric arcs: quiet texture that reads as a cover without competing with the title. */}
      <svg className="absolute -right-10 -top-10 h-[140%] w-auto" viewBox="0 0 200 200" fill="none">
        {[30, 50, 70, 90].map((r) => (
          <circle key={r} cx="150" cy="50" r={r} stroke={tone.line} strokeWidth="1" />
        ))}
      </svg>
      <div className="absolute inset-0 bg-gradient-to-t from-white/25 to-transparent" />
      <div
        className={cn(
          'relative flex h-full flex-col justify-between',
          size === 'sm' ? 'p-3' : size === 'lg' ? 'p-7' : 'p-5',
        )}
      >
        <span
          className={cn(
            'flex items-center justify-center rounded-xl bg-white/80 font-semibold shadow-xs ring-1 ring-black/[0.03]',
            size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-14 w-14 text-lg' : 'h-11 w-11 text-sm',
          )}
          style={{ color: tone.ink }}
        >
          {monogram || '—'}
        </span>
        {size !== 'sm' && (
          <div className="min-w-0">
            <p
              className={cn('truncate font-semibold', size === 'lg' ? 'text-base' : 'text-sm')}
              style={{ color: tone.ink }}
            >
              {label}
            </p>
            {grade && (
              <p className="truncate text-xs font-medium" style={{ color: tone.ink, opacity: 0.7 }}>
                {grade}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
