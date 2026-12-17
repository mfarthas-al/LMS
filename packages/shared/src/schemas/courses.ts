import { z } from 'zod';
import { isExamLevel, LEVELS, MAX_DISCOUNT_PERCENT, MAX_PRICE_CENTS, MEDIUMS, STREAMS } from '../constants/courses';
import { parseYouTubeId } from '../utils/youtube';

/** Optional free text: blank becomes null so it can clear a saved value. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `At most ${max} characters`)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

const title = z.string().trim().min(3, 'At least 3 characters').max(150, 'At most 150 characters');

/**
 * A title that starts with its own number, e.g. "Unit 1 — Algebra", "Lesson 3: Limits", "2. Graphs".
 * Units have their own number box and lessons are numbered from their order, so the title is the
 * name only; that way every subject shows "Unit 8 · Algebra" the same way.
 */
export const TYPED_NUMBER = /^\s*(?:(?:unit|lesson|chapter|module)\s*(?:no\.?\s*)?[#-]?\s*\d+|\d+\s*[.):\-–—])(?:\s|[.:\-–—]|$)/i;

const numberedTitle = (what: 'Units' | 'Lessons') =>
  title.refine(
    (v) => !TYPED_NUMBER.test(v),
    what === 'Units'
      ? 'Leave out the number here — put it in the Unit number box'
      : 'Leave out the number — lessons are numbered automatically',
  );

const required = (label: string, max: number) =>
  z.string({ error: `Enter the ${label}` }).trim().min(1, `Enter the ${label}`).max(max, `At most ${max} characters`);

/**
 * A subject (stored as a Course). It has no typed title: the name is built from subject, level,
 * exam year and medium (see subjectName). The exam year is required for O/L and A/L only; grade 1-9
 * subjects have none.
 */
const courseFields = {
  description: optionalText(5000),
  grade: z.string().trim().max(50, 'At most 50 characters').transform((v) => v || null).nullable().optional(),
  subject: required('subject', 80),
  medium: z.enum(MEDIUMS, { error: 'Choose the medium' }),
  level: z.enum(LEVELS, { error: 'Choose the grade or level' }),
  /** A/L only. The API clears it when the course is not A/L. */
  stream: z.enum(STREAMS).nullable().optional(),
  /** "Buy all units" discount. The course price itself is worked out from its unit prices. */
  discountPercent: z
    .number({ error: 'Enter a discount' })
    .int('Use a whole number')
    .min(0, 'Discount cannot be negative')
    .max(MAX_DISCOUNT_PERCENT, `At most ${MAX_DISCOUNT_PERCENT}%`),
};

const priceCents = z
  .number({ error: 'Enter a price' })
  .int('Use whole cents')
  .min(0, 'Price cannot be negative')
  .max(MAX_PRICE_CENTS, 'Price is too high');

/** Admins only: which teacher owns the course. Ignored for teachers (they always own what they create). */
const teacherId = z.string().trim().min(1, 'Choose a teacher').max(64);

export const courseCreateSchema = z
  .object({ ...courseFields, discountPercent: courseFields.discountPercent.default(0), teacherId: teacherId.optional() })
  .superRefine((v, ctx) => {
    if (isExamLevel(v.level) && !v.grade) ctx.addIssue({ code: 'custom', path: ['grade'], message: 'Enter the exam year' });
  });
export const courseUpdateSchema = z.object({ ...courseFields, teacherId }).partial();
export const coursePublishSchema = z.object({ isPublished: z.boolean() });

export const courseListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['draft', 'published']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

/** A unit is what students buy: it has its own price (0 = free). It may come with a printed handout. */
export const UNIT_NUMBER_MAX = 999;
/**
 * The unit's own number, typed by the teacher (Unit 8 can be added before Unit 5). Units are listed
 * by it; gaps are fine. Leave it out to take the next number after the highest one.
 */
export const unitNumber = z.coerce
  .number({ error: 'Enter the unit number' })
  .int('Whole numbers only, e.g. 8')
  .min(1, 'Unit numbers start at 1')
  .max(UNIT_NUMBER_MAX, `At most ${UNIT_NUMBER_MAX}`);
export const unitSchema = z.object({
  number: unitNumber.optional(),
  title: numberedTitle('Units'),
  priceCents,
  hasHandout: z.boolean().optional(),
});
export const unitUpdateSchema = unitSchema.partial();

/** A YouTube link or bare ID → its video ID. Blank removes the video. */
export const youtubeLinkSchema = z
  .string()
  .trim()
  .max(500)
  .transform((v, ctx) => {
    if (v === '') return null;
    const id = parseYouTubeId(v);
    if (!id) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Paste a valid YouTube video link' });
      return z.NEVER;
    }
    return id;
  });

const lessonFields = {
  title: numberedTitle('Lessons'),
  description: optionalText(5000),
  youtubeUrl: youtubeLinkSchema.nullable().optional(),
  isFreePreview: z.boolean().optional(),
};

export const lessonCreateSchema = z.object(lessonFields);
export const lessonUpdateSchema = z.object(lessonFields).partial();

/** The full list of child IDs in their new order. */
export const reorderSchema = z.object({
  ids: z.array(z.string().min(1).max(64)).min(1).max(500),
});

export const youtubeCheckSchema = z.object({
  url: youtubeLinkSchema.refine((v) => v !== null, 'Paste a YouTube video link'),
});

export type CourseCreateInput = z.infer<typeof courseCreateSchema>;
export type CourseUpdateInput = z.infer<typeof courseUpdateSchema>;
export type CourseListQuery = z.infer<typeof courseListQuerySchema>;
export type UnitInput = z.infer<typeof unitSchema>;
export type UnitUpdateInput = z.infer<typeof unitUpdateSchema>;
/** youtubeUrl here is already the parsed video ID (or null). */
export type LessonCreateInput = z.infer<typeof lessonCreateSchema>;
export type LessonUpdateInput = z.infer<typeof lessonUpdateSchema>;
export type ReorderInput = z.infer<typeof reorderSchema>;
/** What the web/mobile apps send (raw strings before parsing). */
export type LessonFormInput = z.input<typeof lessonCreateSchema>;
