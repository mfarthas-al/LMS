import { z } from 'zod';
import { DISTRICTS, GENDERS, MEDIUMS, STREAMS, STUDENT_GRADES } from '../constants/courses';
import { sriLankaPhoneSchema } from './phone';

export const genderSchema = z.enum(GENDERS, { error: 'Choose male or female' });
export const studentGradeSchema = z.enum(STUDENT_GRADES, { error: 'Choose your grade' });
export const mediumSchema = z.enum(MEDIUMS, { error: 'Choose your medium' });
export const streamSchema = z.enum(STREAMS, { error: 'Choose your A/L stream' });

/** Stream is required for A/L and not allowed for any other grade. */
export function checkStream(v: { grade?: string | null; stream?: string | null }, ctx: z.RefinementCtx) {
  if (v.grade === 'AL' && !v.stream) {
    ctx.addIssue({ code: 'custom', path: ['stream'], message: 'Choose your A/L stream' });
  }
  if (v.stream && v.grade && v.grade !== 'AL') {
    ctx.addIssue({ code: 'custom', path: ['stream'], message: 'Only A/L students choose a stream' });
  }
}

/** Postal address for printed handouts (Sri Lanka). */
export const addressSchema = z.object({
  line1: z.string().trim().min(3, 'Enter your house number and street').max(120, 'At most 120 characters'),
  line2: z
    .string()
    .trim()
    .max(120, 'At most 120 characters')
    .transform((v) => v || null)
    .nullable()
    .optional(),
  city: z.string().trim().min(2, 'Enter your city or town').max(60, 'At most 60 characters'),
  district: z.enum(DISTRICTS, { error: 'Choose your district' }),
  postalCode: z
    .string()
    .trim()
    .transform((v) => v || null)
    .nullable()
    .optional()
    .refine((v) => v == null || /^\d{5}$/.test(v), 'Postal codes have 5 digits'),
});

/**
 * "Complete your profile" for accounts that don't have these details yet (Google sign-ups,
 * accounts made before they were asked, or a student who just moved up to A/L).
 * Students give all of it; teachers and admins only phone and gender.
 */
export const studentDetailsSchema = z
  .object({
    phone: sriLankaPhoneSchema,
    gender: genderSchema,
    grade: studentGradeSchema,
    stream: streamSchema.nullable().optional(),
    medium: mediumSchema,
  })
  .superRefine(checkStream);

export const staffDetailsSchema = z.object({ phone: sriLankaPhoneSchema, gender: genderSchema });

/** Profile page: change any of these. Address null removes it. */
export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2, 'At least 2 characters').max(100, 'At most 100 characters'),
    phone: sriLankaPhoneSchema,
    gender: genderSchema,
    grade: studentGradeSchema,
    stream: streamSchema.nullable(),
    medium: mediumSchema,
    address: addressSchema.nullable(),
  })
  .partial()
  .superRefine(checkStream);

export const handoutListQuerySchema = z.object({
  status: z.enum(['REQUESTED', 'POSTED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export type AddressInput = z.input<typeof addressSchema>;
export type Address = z.output<typeof addressSchema>;
export type StudentDetailsInput = z.input<typeof studentDetailsSchema>;
export type StudentDetails = z.output<typeof studentDetailsSchema>;
export type StaffDetailsInput = z.input<typeof staffDetailsSchema>;
export type StaffDetails = z.output<typeof staffDetailsSchema>;
export type ProfileUpdateInput = z.input<typeof profileUpdateSchema>;
export type ProfileUpdate = z.output<typeof profileUpdateSchema>;
export type HandoutListQuery = z.infer<typeof handoutListQuerySchema>;
