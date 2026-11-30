import { z } from 'zod';
import { PLAYBACK_REPORT_REASONS } from '../types/learn';

/** takeOver: stop playback on the student's other device and play here instead. */
export const playbackStartSchema = z.object({ takeOver: z.boolean().default(false) });
export const playbackReportSchema = z.object({ reason: z.enum(PLAYBACK_REPORT_REASONS) });

export type PlaybackStartInput = z.infer<typeof playbackStartSchema>;
