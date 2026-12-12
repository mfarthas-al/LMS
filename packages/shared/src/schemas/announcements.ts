import { z } from 'zod';
import { LEVELS, STREAMS } from '../constants/courses';

/** GENERAL = ordinary news; SEMINAR = a special class on a set day and time (e.g. an online seminar). */
export const ANNOUNCEMENT_KINDS = ['GENERAL', 'SEMINAR'] as const;
export type AnnouncementKind = (typeof ANNOUNCEMENT_KINDS)[number];

const optionalUrl = z
  .string()
  .trim()
  .max(500, 'At most 500 characters')
  .transform((v) => v || null)
  .nullable()
  .optional()
  .refine((v) => v == null || /^https:\/\/\S+$/i.test(v), 'Paste a link starting with https://');

export const announcementSchema = z
  .object({
    title: z.string().trim().min(3, 'At least 3 characters').max(150, 'At most 150 characters'),
    body: z.string().trim().min(1, 'Write the announcement').max(5000, 'At most 5000 characters'),
    kind: z.enum(ANNOUNCEMENT_KINDS).default('GENERAL'),
    /** Seminar start as an ISO date-time (with time zone). Required for a seminar. */
    eventAt: z.string().datetime({ offset: true, error: 'Pick the date and time' }).nullable().optional(),
    joinUrl: optionalUrl,
    /** Who it's for: null = everyone. */
    audienceLevel: z.enum(LEVELS).nullable().optional(),
    audienceStream: z.enum(STREAMS).nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'SEMINAR' && !v.eventAt) {
      ctx.addIssue({ code: 'custom', path: ['eventAt'], message: 'Pick the date and time of the seminar' });
    }
    if (v.audienceStream && v.audienceLevel !== 'AL') {
      ctx.addIssue({ code: 'custom', path: ['audienceStream'], message: 'Only A/L has streams' });
    }
  });

export const announcementListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  kind: z.enum(ANNOUNCEMENT_KINDS).optional(),
  /** Seminars starting at or after this time (ISO), e.g. for the calendar. */
  from: z.string().datetime({ offset: true }).optional(),
});

/** Close a dashboard card: "course:<id>" (its new lessons) or "seminar:<id>". */
export const feedDismissSchema = z.object({
  key: z
    .string()
    .max(100)
    .regex(/^(course|seminar):[A-Za-z0-9_-]{1,64}$/, 'Unknown card'),
});

export type AnnouncementInput = z.input<typeof announcementSchema>;
export type AnnouncementData = z.output<typeof announcementSchema>;
export type AnnouncementListQuery = z.infer<typeof announcementListQuerySchema>;
export type FeedDismissInput = z.infer<typeof feedDismissSchema>;
