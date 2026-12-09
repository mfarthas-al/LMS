import type { Level, Medium, Stream } from '../constants/courses';
import type { PaymentStatus } from '../constants/payments';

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
  viewer: ViewerCourseState;
}

/** Published course page. Lesson IDs are fine to show; video IDs never are. */
export interface CatalogCourseDetail extends CatalogCourse {
  units: {
    id: string;
    title: string;
    /** 1, 2, 3... in course order. */
    number: number;
    priceCents: number;
    viewer: ViewerUnitState;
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
  /** The unit bought, or null when the payment was for all units. */
  unit: { id: string; title: string; number: number } | null;
}

export interface AdminPaymentRow extends StudentPayment {
  student: { id: string; name: string; email: string };
  reviewedBy: { id: string; name: string } | null;
}
