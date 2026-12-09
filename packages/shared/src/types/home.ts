import type { Level, Medium, Stream } from '../constants/courses';

/** A published course as shown on the public home page. No video IDs or private data. */
export interface HomeCourse {
  id: string;
  title: string;
  subject: string | null;
  grade: string | null;
  medium: Medium | null;
  level: Level | null;
  /** A/L only. */
  stream: Stream | null;
  priceCents: number;
  teacher: { id: string; name: string };
  lessonCount: number;
  /** Students with active access. */
  enrolledCount: number;
}

export interface HomeTeacher {
  id: string;
  name: string;
  /** Distinct subjects of the teacher's published courses. */
  subjects: string[];
  courseCount: number;
  studentCount: number;
}

/** Everything the public home page shows, in one cached response (GET /public/home). */
export interface HomeData {
  stats: { courses: number; students: number; teachers: number };
  /** Published courses, most enrolled first (capped). */
  courses: HomeCourse[];
  /** Teachers with at least one published course, most students first. */
  teachers: HomeTeacher[];
  generatedAt: string;
}
