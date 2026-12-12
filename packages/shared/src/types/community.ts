import type { Level, Stream } from '../constants/courses';
import type { Role } from '../constants/roles';
import type { AnnouncementKind } from '../schemas/announcements';

/** Who did something, with the role they had at the time. */
export interface ActorRef {
  id: string;
  name: string;
  role: Role;
}

/** One entry in the activity (audit) log. */
export interface ActivityEntry {
  id: string;
  action: string;
  createdAt: string;
  /** Null for actions with no signed-in user (e.g. a failed sign-in). */
  actor: ActorRef | null;
  targetType: string | null;
  targetId: string | null;
  /** Context saved with the action, e.g. courseTitle, lessonTitle, teacherName. Display only. */
  details: Record<string, string | number | boolean | null>;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: ActorRef;
  /** Photo uploads are planned; always null for now. */
  imageUrl: string | null;
  /** Whether the viewer may edit or delete it (its author, or an admin). */
  canManage: boolean;
  kind: AnnouncementKind;
  /** Seminar start (ISO); null for general announcements. */
  eventAt: string | null;
  joinUrl: string | null;
  /** Who it's for; null level = everyone. */
  audienceLevel: Level | null;
  audienceStream: Stream | null;
}

/** Lessons that went live recently in one subject, for a "new lesson" card. */
export interface FeedLessonGroup {
  /** Pass to the dismiss call to close the card. */
  key: string;
  course: { id: string; title: string; teacherName: string };
  /** True when the whole subject is new (published in the feed window). */
  isNewSubject: boolean;
  /** The student owns this subject or some of its units. */
  owned: boolean;
  /** Newest first, at most 3; `total` says how many there are. */
  lessons: { id: string; title: string; number: string }[];
  total: number;
  latestAt: string;
}

/** What the student dashboard's "For you" section shows. */
export interface StudentFeed {
  /** Upcoming seminars for the student's level/stream, soonest first. */
  seminars: (Announcement & { key: string })[];
  newLessons: FeedLessonGroup[];
}

/** A student enrolled in one or more of the teacher's courses. No payment details. */
export interface TeacherStudent {
  id: string;
  name: string;
  email: string;
  courses: { id: string; title: string; enrolledAt: string }[];
  firstEnrolledAt: string;
}

export interface TeacherOverview {
  /** Different students across all the teacher's courses. */
  students: number;
  /** Student × course pairs (one student in two courses counts twice). */
  enrollments: number;
}
