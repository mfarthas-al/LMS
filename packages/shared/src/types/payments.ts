import type { Level, Medium, Stream } from '../constants/courses';
import type { PaymentStatus } from '../constants/payments';
import type { HandoutStatus } from './auth';
import type { LessonProgressInfo } from './learn';

/** How far a student is through a subject's lessons. */
export interface CourseProgress {
  completedLessons: number;
  /** Lessons with a video that the student can watch. */
  totalLessons: number;
  /** 0-100 */
  percent: number;
}

/** Where the signed-in student stands with a course. */
export interface ViewerCourseState {
  status: 'none' | 'enrolled' | 'pending' | 'rejected';
  /** Latest rejection reason, when status is 'rejected'. */
  rejectReason: string | null;
  /** First lesson the viewer can open (for "Start learning" / "Watch free preview"). */
  firstLessonId: string | null;
  /** Units the viewer has (bought, or free). */
  ownedUnitCount: number;
  /** What "buy all" costs this viewer: the units they don't have yet, with the discount. */
  buyAllCents: number;
}

/** Where the signed-in student stands with one unit. */
export interface ViewerUnitState {
  status: 'none' | 'owned' | 'pending' | 'rejected';
  rejectReason: string | null;
  /** The viewer's printed-handout request for this unit, if any. */
  handout: { status: HandoutStatus; requestedAt: string; postedAt: string | null } | null;
}

export interface CatalogCourse {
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
  /** Cheapest paid unit, for "from Rs. X per unit"; null when every unit is free. */
  fromUnitPriceCents: number | null;
  teacher: { id: string; name: string };
  unitCount: number;
  lessonCount: number;
  /** Students with active access. */
  enrolledCount: number;
  /** Total video length in seconds, once lesson durations are recorded (YouTube Data API). */
  durationSeconds?: number | null;
  /** The student's progress through the lessons they can watch (My subjects only). */
  progress?: CourseProgress | null;
  viewer: ViewerCourseState;
}

/** Published course page. Lesson IDs are fine to show; video IDs never are. */
export interface CatalogCourseDetail extends CatalogCourse {
  units: {
    id: string;
    title: string;
    /** The teacher's unit number. Units come in this order; there may be gaps (5, 8, 9). */
    number: number;
    priceCents: number;
    /** A printed handout can be posted to students who own this unit. */
    hasHandout: boolean;
    viewer: ViewerUnitState;
    lessons: {
      id: string;
      title: string;
      isFreePreview: boolean;
      hasVideo: boolean;
      durationSeconds: number | null;
      progress: LessonProgressInfo | null;
    }[];
  }[];
}

export interface BankDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  instructions: string | null;
}

export interface StudentPayment {
  id: string;
  status: PaymentStatus;
  /** Course price when the slip was submitted. */
  amountCents: number;
  /** Amount the student says is on the slip. */
  slipAmountCents: number | null;
  slipReference: string | null;
  slipMimeType: string | null;
  paidAt: string | null;
  createdAt: string;
  reviewedAt: string | null;
  rejectReason: string | null;
  course: { id: string; title: string };
  /** The unit bought, or null when the payment was for all units. */
  unit: { id: string; title: string; number: number } | null;
}

export interface AdminPaymentRow extends StudentPayment {
  student: { id: string; name: string; email: string };
  reviewedBy: { id: string; name: string } | null;
}
