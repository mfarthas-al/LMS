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

/**
 * A subject's name, built from its fields so it never disagrees with them:
 * "ICT · O/L 2027 · Sinhala". A level typed into the year ("A/L 2027") isn't repeated.
 */
export function subjectName(f: { subject: string; level: Level; grade: string; medium: Medium }): string {
  const year = f.grade.trim().replace(/^(O\/L|A\/L)\s*/i, '').trim();
  return [f.subject.trim(), [LEVEL_LABEL[f.level], year].filter(Boolean).join(' '), MEDIUM_LABEL[f.medium]].join(' · ');
}

/** Prices are stored in LKR cents. Upper bound: Rs. 1,000,000. */
export const MAX_PRICE_CENTS = 100_000_000;

/** Highest "buy all units" discount a course can have. */
export const MAX_DISCOUNT_PERCENT = 90;

/**
 * Price of several units bought together: their total minus the course's "buy all" discount,
 * rounded to whole rupees. The API and the apps both use this, so the numbers always match.
 */
export function bundlePriceCents(unitPricesCents: number[], discountPercent: number): number {
  const total = unitPricesCents.reduce((sum, p) => sum + p, 0);
  const pct = Math.min(Math.max(Math.round(discountPercent), 0), MAX_DISCOUNT_PERCENT);
  return Math.round((total * (100 - pct)) / 100 / 100) * 100;
}

/** "Rs. 2,500" / "Rs. 2,500.50" / "Free". */
export function formatLkr(cents: number): string {
  if (cents === 0) return 'Free';
  const rupees = cents / 100;
  return `Rs. ${rupees.toLocaleString('en-LK', {
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
