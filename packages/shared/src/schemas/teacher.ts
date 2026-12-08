import { z } from 'zod';

/** A teacher's list of students enrolled in their courses. */
export const teacherStudentsQuerySchema = z.object({
  courseId: z.string().trim().max(64).optional(),
  /** Matches the student's name or email. */
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type TeacherStudentsQuery = z.infer<typeof teacherStudentsQuerySchema>;
