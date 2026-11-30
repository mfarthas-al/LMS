/** Why the viewer may watch a lesson. */
export type LessonAccess = 'enrolled' | 'free_preview' | 'staff';

export interface LearnOutlineLesson {
  id: string;
  title: string;
  isFreePreview: boolean;
  hasVideo: boolean;
  /** True when the viewer can't watch it (not enrolled and not a free preview). */
  locked: boolean;
}

/** Lesson page data. Never contains a video ID; that only comes from a playback grant. */
export interface LearnLesson {
  lesson: { id: string; title: string; description: string | null; hasVideo: boolean };
  course: { id: string; title: string; teacherName: string };
  units: { id: string; title: string; lessons: LearnOutlineLesson[] }[];
  /** 'locked': a student looking at a lesson they haven't bought (outline only, can't play). */
  access: LessonAccess | 'locked';
}

/** Issued per play. Valid while heartbeats keep arriving; one per student at a time. */
export interface PlaybackGrant {
  playbackId: string;
  videoId: string;
  /** Lines drawn over the video, e.g. name, email, short account code. */
  watermark: string[];
  heartbeatSeconds: number;
}

export const PLAYBACK_REPORT_REASONS = ['watermark_tampered', 'player_tampered'] as const;
export type PlaybackReportReason = (typeof PLAYBACK_REPORT_REASONS)[number];
