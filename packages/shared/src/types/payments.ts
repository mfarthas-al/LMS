import type { Level, Medium, Stream } from '../constants/courses';
import type { PaymentStatus } from '../constants/payments';

/** Where the signed-in student stands with a course. */
export interface ViewerCourseState {
  status: 'none' | 'enrolled' | 'pending' | 'rejected';
  /** Latest rejection reason, when status is 'rejected'. */
  rejectReason: string | null;
  /** First lesson the viewer can open (for "Start learning" / "Watch free preview"). */
  firstLessonId: string | null;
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
  priceCents: number;
  teacher: { id: string; name: string };
  unitCount: number;
  lessonCount: number;
  /** Students with active access. */
  enrolledCount: number;
  /** Total video length in seconds, once lesson durations are recorded (YouTube Data API). */
  durationSeconds?: number | null;
  viewer: ViewerCourseState;
}

/** Published course page. Lesson IDs are fine to show; video IDs never are. */
export interface CatalogCourseDetail extends CatalogCourse {
  units: {
    id: string;
    title: string;
    lessons: { id: string; title: string; isFreePreview: boolean; hasVideo: boolean }[];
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
}

export interface AdminPaymentRow extends StudentPayment {
  student: { id: string; name: string; email: string };
  reviewedBy: { id: string; name: string } | null;
}
