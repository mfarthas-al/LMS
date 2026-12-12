import { z } from 'zod';
import { LEVELS, MAX_PRICE_CENTS, STREAMS } from '../constants/courses';
import { PAYMENT_STATUSES } from '../constants/payments';

/** Explore sort orders. "popular" = most students with access (approved purchases and free enrolments). */
export const CATALOG_SORTS = ['popular', 'newest', 'price_low', 'price_high', 'title'] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

export const catalogQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  level: z.enum(LEVELS).optional(),
  /** A/L stream; only with level AL. */
  stream: z.enum(STREAMS).optional(),
  sort: z.enum(CATALOG_SORTS).default('popular'),
  /** Students: only subjects for their grade, stream and medium (plus ones they own). */
  forMe: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

/** Bank-slip form fields (sent as multipart text fields next to the file). */
export const slipUploadSchema = z.object({
  courseId: z.string().min(1).max(64),
  /** Buy one unit. Leave out to buy every unit of the course you don't have yet (with the discount). */
  unitId: z.string().min(1).max(64).optional(),
  reference: z.string().trim().min(2, 'Enter the reference number on the slip').max(100),
  /** Rupees as typed, e.g. "2,500" or "2500.50" → cents. */
  amount: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = Number(v.replace(/,/g, ''));
      if (v === '' || !Number.isFinite(n) || n <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter the amount you paid' });
        return z.NEVER;
      }
      const cents = Math.round(n * 100);
      if (cents > MAX_PRICE_CENTS) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Amount is too high' });
        return z.NEVER;
      }
      return cents;
    }),
  /** yyyy-mm-dd, not in the future. */
  paidAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick the date you paid')
    .refine((v) => new Date(`${v}T00:00:00`) <= new Date(), 'Date can’t be in the future'),
});

export const bankDetailsSchema = z.object({
  bankName: z.string().trim().min(2, 'Required').max(100),
  accountName: z.string().trim().min(2, 'Required').max(100),
  accountNumber: z.string().trim().min(4, 'Required').max(40),
  branch: z.string().trim().min(2, 'Required').max(100),
  instructions: z
    .string()
    .trim()
    .max(1000)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
});

export const adminPaymentListSchema = z.object({
  status: z.enum(PAYMENT_STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const paymentRejectSchema = z.object({
  reason: z.string().trim().min(3, 'Tell the student why').max(500),
});

export type CatalogQuery = z.infer<typeof catalogQuerySchema>;
export type SlipUploadInput = z.infer<typeof slipUploadSchema>;
export type SlipUploadForm = z.input<typeof slipUploadSchema>;
export type BankDetailsInput = z.infer<typeof bankDetailsSchema>;
export type AdminPaymentListQuery = z.infer<typeof adminPaymentListSchema>;
