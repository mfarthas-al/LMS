import type { Level, Medium, Stream } from '../constants/courses';

export interface CourseSummary {
  id: string;
  title: string;
  description: string | null;
  grade: string | null;
  subject: string | null;
  medium: Medium | null;
  level: Level | null;
  /** A/L only. */
  stream: Stream | null;
  priceCents: number;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  teacher: { id: string; name: string };
  unitCount: number;
  lessonCount: number;
  /** Students with active access to the whole course. */
  enrolledCount: number;
}

/** Authoring view (course owner and admins only): includes video IDs. */
export interface ManagedLesson {
  id: string;
  title: string;
  description: string | null;
  position: number;
  isFreePreview: boolean;
  youtubeVideoId: string | null;
}

export interface ManagedUnit {
  id: string;
  title: string;
  position: number;
  lessons: ManagedLesson[];
}

export interface ManagedCourse extends CourseSummary {
  units: ManagedUnit[];
  /** True when students have bought it; such courses can be unpublished but not deleted. */
  hasStudents: boolean;
  /** Whether the viewer may edit content (the owning teacher, or an admin). */
  canEdit: boolean;
  /** Whether the viewer may change the owning teacher (admins). */
  canChangeTeacher: boolean;
}

export interface YouTubeCheckResult {
  videoId: string;
  title: string;
  authorName: string | null;
  thumbnailUrl: string;
}
