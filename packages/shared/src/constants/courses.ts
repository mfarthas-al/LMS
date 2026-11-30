/** Language a course is taught in. */
export const MEDIUMS = ['SINHALA', 'TAMIL', 'ENGLISH'] as const;
export type Medium = (typeof MEDIUMS)[number];

export const MEDIUM_LABEL: Record<Medium, string> = {
  SINHALA: 'Sinhala',
  TAMIL: 'Tamil',
  ENGLISH: 'English',
};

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
