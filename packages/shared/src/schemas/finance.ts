import { z } from 'zod';
import { MAX_PRICE_CENTS } from '../constants/courses';
import { EXPENSE_CATEGORIES, PAYOUT_METHODS } from '../constants/finance';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** yyyy-mm-dd (a Sri Lanka calendar day). */
export const dayString = z.string().regex(ISO_DATE, 'Pick a date');

/** A yyyy-mm-dd day that isn't in the future. */
const pastDay = dayString.refine((v) => new Date(`${v}T00:00:00+05:30`).getTime() <= Date.now(), 'Date can’t be in the future');

/** Rupees as typed ("2,500", "2500.50", "-1,000" when negative is allowed) → cents. */
function rupees(opts: { allowNegative?: boolean; message?: string } = {}) {
  const message = opts.message ?? 'Enter an amount';
  return z
    .union([z.string(), z.number()])
    .transform((raw, ctx) => {
      const v = String(raw).trim();
      const n = Number(v.replace(/,/g, ''));
      if (v === '' || !Number.isFinite(n) || n === 0 || (!opts.allowNegative && n < 0)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
        return z.NEVER;
      }
      const cents = Math.round(n * 100);
      if (Math.abs(cents) > MAX_PRICE_CENTS * 1000) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Amount is too high' });
        return z.NEVER;
      }
      return cents;
    });
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

/** Optional date range; leaving both out means "all time". */
export const financeRangeSchema = z
  .object({ from: dayString.optional(), to: dayString.optional() })
  .refine((r) => !r.from || !r.to || r.from <= r.to, { message: 'Start must be before end', path: ['to'] });

const sharePercent = z.coerce
  .number({ message: 'Enter a percentage' })
  .int('Whole numbers only')
  .min(0, 'At least 0%')
  .max(100, 'At most 100%');

/** A teacher's share. null = back to the platform default. */
export const teacherShareSchema = z.object({ sharePercent: sharePercent.nullable() });
/** A subject's own share, overriding the teacher's. null = use the teacher's share. */
export const courseShareSchema = z.object({ teacherSharePercent: sharePercent.nullable() });

export const payoutCreateSchema = z.object({
  teacherId: z.string().min(1, 'Choose a teacher').max(64),
  amount: rupees({ message: 'Enter the amount you paid' }),
  method: z.enum(PAYOUT_METHODS, { message: 'Choose how you paid' }),
  reference: optionalText(100),
  paidOn: pastDay,
  note: optionalText(500),
});

/** Fixes a mistake without editing history: a new entry, positive or negative, with a reason. */
export const payoutAdjustmentSchema = z.object({
  teacherId: z.string().min(1, 'Choose a teacher').max(64),
  adjustsId: z.string().min(1).max(64).optional(),
  amount: rupees({ allowNegative: true, message: 'Enter the correction, e.g. -5,000 or 2,000' }),
  paidOn: pastDay,
  note: z.string().trim().min(3, 'Say why this correction is needed').max(500),
});

export const payoutListQuerySchema = z.object({
  teacherId: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

/** Sent as form fields (with an optional receipt file). */
export const expenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES, { message: 'Choose a category' }),
  amount: rupees({ message: 'Enter the amount spent' }),
  spentOn: pastDay,
  description: z.string().trim().min(2, 'Say what it was for').max(300),
});

export const expenseListQuerySchema = z
  .object({
    from: dayString.optional(),
    to: dayString.optional(),
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(200).default(50),
  });

export const TEACHER_PAYMENT_FILTERS = ['all', 'approved', 'in_review', 'rejected'] as const;
export type TeacherPaymentFilter = (typeof TEACHER_PAYMENT_FILTERS)[number];

/** A teacher's payments page (own subjects only). */
export const teacherPaymentsQuerySchema = z.object({
  status: z.enum(TEACHER_PAYMENT_FILTERS).default('all'),
  courseId: z.string().trim().max(64).optional(),
  /** Student name or slip reference. */
  search: z.string().trim().max(100).optional(),
  from: dayString.optional(),
  to: dayString.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(1000).default(25),
});

export type FinanceRange = z.infer<typeof financeRangeSchema>;
export type TeacherShareInput = z.infer<typeof teacherShareSchema>;
export type CourseShareInput = z.infer<typeof courseShareSchema>;
export type PayoutCreateInput = z.infer<typeof payoutCreateSchema>;
export type PayoutAdjustmentInput = z.infer<typeof payoutAdjustmentSchema>;
export type PayoutListQuery = z.infer<typeof payoutListQuerySchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;
export type TeacherPaymentsQuery = z.infer<typeof teacherPaymentsQuerySchema>;
