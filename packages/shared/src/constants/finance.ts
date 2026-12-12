/**
 * Money rules (see docs/LOGBOOK.md, "Teacher finance"):
 * - Gross income = approved payments only.
 * - Teacher earned = gross × the teacher's share, fixed on each payment when it is approved.
 * - Due to teacher = earned − payouts. Platform commission = gross − teacher earned.
 * - Net profit = platform commission − expenses.
 */

/** Teacher's share of each payment when nothing else is set, in percent. */
export const DEFAULT_TEACHER_SHARE = 80;

/** Share in force for a subject: the subject's override, else the teacher's, else the default. */
export function effectiveShare(teacherShare: number | null | undefined, subjectOverride: number | null | undefined): number {
  return subjectOverride ?? teacherShare ?? DEFAULT_TEACHER_SHARE;
}

/** The teacher's part of a payment, in cents, rounded to the nearest cent. */
export function teacherCut(amountCents: number, sharePercent: number): number {
  return Math.round((amountCents * sharePercent) / 100);
}

export const PAYOUT_METHODS = ['BANK_TRANSFER', 'CASH', 'OTHER'] as const;
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];
/** Corrections are separate entries with this method (and may be negative). */
export type PayoutKind = PayoutMethod | 'ADJUSTMENT';

export const PAYOUT_METHOD_LABEL: Record<PayoutKind, string> = {
  BANK_TRANSFER: 'Bank transfer',
  CASH: 'Cash',
  OTHER: 'Other',
  ADJUSTMENT: 'Adjustment',
};

export const EXPENSE_CATEGORIES = ['HOSTING', 'VIDEO', 'STAFF', 'MARKETING', 'BANK_CHARGES', 'OTHER'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  HOSTING: 'Hosting',
  VIDEO: 'Video',
  STAFF: 'Staff',
  MARKETING: 'Marketing',
  BANK_CHARGES: 'Bank charges',
  OTHER: 'Other',
};
