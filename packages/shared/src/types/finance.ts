import type { ExpenseCategory, PayoutKind } from '../constants/finance';
import type { PaymentStatus } from '../constants/payments';
import type { Paginated } from './auth';

/** The range a report covers; null ends mean "since the start" / "until now". */
export interface ReportRange {
  from: string | null;
  to: string | null;
}

/** One month of a trend chart, "2026-07". */
export interface MonthTotal {
  month: string;
  grossCents: number;
  earnedCents: number;
}

/** Teacher dashboard money tiles and tables (own subjects only). */
export interface TeacherEarnings {
  range: ReportRange;
  /** The teacher's current share (subjects may override it). */
  sharePercent: number;
  /** Approved payments on the teacher's subjects in the range. */
  collectedCents: number;
  /** The teacher's part of those. */
  earnedCents: number;
  /** Payouts recorded in the range. */
  paidCents: number;
  /** All time: everything earned minus everything paid out. Not limited by the range. */
  balanceCents: number;
  /** Slips on the teacher's subjects waiting for review (not counted as income yet). */
  inReviewCents: number;
  /** Last 6 months, oldest first. */
  monthly: MonthTotal[];
  byCourse: {
    courseId: string;
    title: string;
    sharePercent: number;
    students: number;
    collectedCents: number;
    earnedCents: number;
  }[];
}

/** A payment on one of the teacher's subjects. */
export interface TeacherPaymentRow {
  id: string;
  student: { id: string; name: string };
  course: { id: string; title: string };
  unit: { title: string; number: number } | null;
  amountCents: number;
  status: PaymentStatus;
  /** Fixed at approval; null until then. */
  sharePercent: number | null;
  shareCents: number | null;
  reference: string | null;
  submittedAt: string;
  approvedAt: string | null;
}

export interface TeacherPaymentList extends Paginated<TeacherPaymentRow> {
  summary: { approvedCents: number; earnedCents: number; inReviewCents: number; rejectedCount: number };
}

export interface PayoutRow {
  id: string;
  teacher: { id: string; name: string };
  amountCents: number;
  method: PayoutKind;
  reference: string | null;
  paidOn: string;
  note: string | null;
  adjustsId: string | null;
  createdBy: { id: string; name: string };
  createdAt: string;
}

export interface ExpenseRow {
  id: string;
  category: ExpenseCategory;
  amountCents: number;
  spentOn: string;
  description: string;
  receiptMimeType: string | null;
  createdBy: { id: string; name: string };
  createdAt: string;
}

export interface ExpenseList extends Paginated<ExpenseRow> {
  totalCents: number;
  byCategory: { category: ExpenseCategory; amountCents: number }[];
}

/** Super admin: one teacher's line in the finance overview. */
export interface FinanceTeacherRow {
  teacherId: string;
  name: string;
  sharePercent: number;
  /** null = platform default. */
  customShare: number | null;
  courses: number;
  students: number;
  grossCents: number;
  earnedCents: number;
  paidCents: number;
  /** All time, not limited by the range. */
  dueCents: number;
}

export interface FinanceOverview {
  range: ReportRange;
  grossCents: number;
  teacherShareCents: number;
  commissionCents: number;
  expensesCents: number;
  netProfitCents: number;
  paidToTeachersCents: number;
  /** All time: total earned by teachers minus total paid to them. */
  dueToTeachersCents: number;
  /** Slips waiting for review: not income yet. */
  inReviewCents: number;
  monthly: (MonthTotal & { commissionCents: number; expensesCents: number })[];
  teachers: FinanceTeacherRow[];
  courses: {
    courseId: string;
    title: string;
    teacherId: string;
    teacherName: string;
    /** The teacher's own share, used when the subject has none. */
    teacherSharePercent: number;
    sharePercent: number;
    /** null = uses the teacher's share. */
    customShare: number | null;
    students: number;
    grossCents: number;
    teacherCents: number;
    platformCents: number;
  }[];
}

/** A teacher's statement: earnings and payouts in a range, with the running balance. */
export interface TeacherStatement {
  teacher: { id: string; name: string; email: string };
  range: ReportRange;
  sharePercent: number;
  /** Balance before the range starts. */
  openingCents: number;
  earnedCents: number;
  paidCents: number;
  /** Balance at the end of the range. */
  closingCents: number;
  lines: {
    date: string;
    kind: 'earning' | 'payout';
    description: string;
    /** Positive: earned. Negative: paid out (adjustments may flip the sign). */
    amountCents: number;
    balanceCents: number;
  }[];
}
