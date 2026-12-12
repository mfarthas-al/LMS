import { z } from 'zod';
import { PLAYBACK_REPORT_REASONS } from '../types/learn';

/** takeOver: stop playback on the student's other device and play here instead. */
export const playbackStartSchema = z.object({ takeOver: z.boolean().default(false) });
export const playbackReportSchema = z.object({ reason: z.enum(PLAYBACK_REPORT_REASONS) });

/**
 * Sent with each heartbeat: the parts of the video actually played since the last one, as
 * [from, to] seconds, the current position and the length the player sees.
 * All optional so older apps that send an empty heartbeat keep working.
 */
const second = z.number().min(0).max(86_400);
export const playbackProgressSchema = z.object({
  position: second.optional(),
  duration: second.optional(),
  ranges: z
    .array(z.tuple([second, second]).refine(([a, b]) => b >= a, 'Range must not go backwards'))
    .max(100)
    .optional(),
});
export type PlaybackProgressInput = z.infer<typeof playbackProgressSchema>;

export type PlaybackStartInput = z.infer<typeof playbackStartSchema>;
