/** Why the viewer may watch a lesson. */
export type LessonAccess = 'enrolled' | 'free_preview' | 'staff';

/** A lesson counts as complete once this share of its video has really been watched. */
export const LESSON_COMPLETE_SHARE = 0.9;

/** The viewer's progress on one lesson (students only; null for staff or when never started). */
export interface LessonProgressInfo {
  /** 0-100, share of the video really watched (skipping ahead doesn't count). */
  percent: number;
  completed: boolean;
}

export interface LearnOutlineLesson {
  id: string;
  title: string;
  isFreePreview: boolean;
  hasVideo: boolean;
  durationSeconds: number | null;
  progress: LessonProgressInfo | null;
  /** True when the viewer can't watch it (not enrolled and not a free preview). */
  locked: boolean;
}

/** Lesson page data. Never contains a video ID; that only comes from a playback grant. */
export interface LearnLesson {
  lesson: {
    id: string;
    title: string;
    description: string | null;
    hasVideo: boolean;
    durationSeconds: number | null;
    progress: LessonProgressInfo | null;
  };
  course: { id: string; title: string; teacherName: string };
  /** number: the teacher's unit number (units come in this order; there may be gaps). */
  units: { id: string; title: string; number: number; lessons: LearnOutlineLesson[] }[];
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
  /** Second to start from (where the student stopped last time); 0 = from the beginning. */
  resumeAt: number;
}

/** A lesson the student started but hasn't finished, for "Continue watching". */
export interface ContinueWatchingItem {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  courseTitle: string;
  unitTitle: string;
  percent: number;
  positionSeconds: number;
  durationSeconds: number | null;
  lastWatchedAt: string;
}

export const PLAYBACK_REPORT_REASONS = ['watermark_tampered', 'player_tampered'] as const;
export type PlaybackReportReason = (typeof PLAYBACK_REPORT_REASONS)[number];
