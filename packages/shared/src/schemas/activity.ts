import { z } from 'zod';
import { ACTIVITY_CATEGORIES } from '../constants/activity';
import { ROLES } from '../constants/roles';

/** Admin activity log filters. */
export const activityQuerySchema = z.object({
  category: z.enum(ACTIVITY_CATEGORIES).optional(),
  /** Role of the person who did it, e.g. only actions by teachers. */
  actorRole: z.enum(ROLES).optional(),
  actorId: z.string().trim().max(64).optional(),
  courseId: z.string().trim().max(64).optional(),
  /** Matches the actor's name or email. */
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type ActivityQuery = z.infer<typeof activityQuerySchema>;
