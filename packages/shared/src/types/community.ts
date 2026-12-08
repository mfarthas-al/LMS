import type { Role } from '../constants/roles';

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
