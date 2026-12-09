/** Language a course is taught in. */
export const MEDIUMS = ['SINHALA', 'TAMIL', 'ENGLISH'] as const;
export type Medium = (typeof MEDIUMS)[number];

export const MEDIUM_LABEL: Record<Medium, string> = {
  SINHALA: 'Sinhala',
  TAMIL: 'Tamil',
  ENGLISH: 'English',
};

/** Exam level: O/L (Ordinary Level) or A/L (Advanced Level). */
export const LEVELS = ['OL', 'AL'] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_LABEL: Record<Level, string> = { OL: 'O/L', AL: 'A/L' };

/** A/L streams. Only A/L has streams; an O/L course or student never has one. */
export const STREAMS = ['PHYSICAL_SCIENCE', 'BIO_SCIENCE', 'COMMERCE', 'ARTS', 'TECHNOLOGY'] as const;
export type Stream = (typeof STREAMS)[number];

export const STREAM_LABEL: Record<Stream, string> = {
  PHYSICAL_SCIENCE: 'Physical Science',
  BIO_SCIENCE: 'Bio Science',
  COMMERCE: 'Commerce',
  ARTS: 'Arts',
  TECHNOLOGY: 'Technology',
};

/** "O/L", "A/L", "A/L Physical Science" — or null when the level is unknown. */
export function levelStreamLabel(level: Level | null, stream: Stream | null): string | null {
  if (!level) return null;
  if (level === 'AL' && stream) return `A/L ${STREAM_LABEL[stream]}`;
  return LEVEL_LABEL[level];
}

/** Prices are stored in LKR cents. Upper bound: Rs. 1,000,000. */
export const MAX_PRICE_CENTS = 100_000_000;

/** "Rs. 2,500" / "Rs. 2,500.50" / "Free". */
export function formatLkr(cents: number): string {
  if (cents === 0) return 'Free';
  const rupees = cents / 100;
  return `Rs. ${rupees.toLocaleString('en-LK', {
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
