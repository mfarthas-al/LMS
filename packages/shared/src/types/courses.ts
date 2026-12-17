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
  /** Price of all units together, after the discount. */
  priceCents: number;
  /** Sum of the unit prices, before the discount. */
  unitsTotalCents: number;
  /** "Buy all units" discount, 0-90. */
  discountPercent: number;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  teacher: { id: string; name: string };
  unitCount: number;
  lessonCount: number;
  /** Students with access to the whole course or at least one unit. */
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
  /** Video length, once known (YouTube Data API). */
  durationSeconds: number | null;
}

export interface ManagedUnit {
  id: string;
  title: string;
  /** The unit number the teacher typed (units are listed by it; gaps are allowed). */
  position: number;
  priceCents: number;
  /** A printed handout can be posted to students who bought it. */
  hasHandout: boolean;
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
