import { z } from 'zod';

export const announcementSchema = z.object({
  title: z.string().trim().min(3, 'At least 3 characters').max(150, 'At most 150 characters'),
  body: z.string().trim().min(1, 'Write the announcement').max(5000, 'At most 5000 characters'),
});

export const announcementListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type AnnouncementInput = z.infer<typeof announcementSchema>;
export type AnnouncementListQuery = z.infer<typeof announcementListQuerySchema>;
