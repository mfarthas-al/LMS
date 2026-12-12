import { BadRequestException, ConflictException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  bundlePriceCents,
  type CatalogCourse,
  type CourseProgress,
  type LessonProgressInfo,
  type CatalogCourseDetail,
  type CatalogQuery,
  type CatalogSort,
  type HandoutStatus,
  type Medium,
  type Stream,
  type Level,
  type Paginated,
  type ViewerCourseState,
  type ViewerUnitState,
} from '@lms/shared';
import { activeEnrollment, studentCountsByCourse } from '../../common/course-access';
import { subjectsForStudent } from '../../common/student-match';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { LessonDurationsService } from '../courses/lesson-durations.service';
import { AuditService } from '../audit/audit.service';


const listInclude = {
  teacher: { select: { id: true, name: true } },
  units: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      title: true,
      position: true,
      priceCents: true,
      hasHandout: true,
      lessons: {
        orderBy: { position: 'asc' },
        select: { id: true, title: true, isFreePreview: true, youtubeVideoId: true, durationSeconds: true },
      },
    },
  },
} satisfies Prisma.CourseInclude;

type CourseRow = Prisma.CourseGetPayload<{ include: typeof listInclude }>;

interface Viewer {
  course: ViewerCourseState;
  units: Map<string, ViewerUnitState>;
}

const notFound = () => new NotFoundException({ code: 'COURSE_NOT_FOUND', message: 'Subject not found' });

/**
 * Course catalogue for students and the single source of truth for who is enrolled.
 * Only published courses are listed. Lesson IDs are shown; video IDs never are.
 */
@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    // Optional so unit tests can build the service without it.
    @Optional() private readonly durations?: LessonDurationsService,
  ) {}

  async catalog(actor: RequestUser, query: CatalogQuery): Promise<Paginated<CatalogCourse>> {
    const and: Prisma.CourseWhereInput[] = [{ isPublished: true }];
    if (query.forMe && actor.role === 'STUDENT') and.push(await this.forStudent(actor.id));
    if (query.level) and.push({ level: query.level, ...(query.level === 'AL' && query.stream ? { stream: query.stream } : {}) });
    if (query.search) {
      and.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { subject: { contains: query.search, mode: 'insensitive' } },
          { grade: { contains: query.search, mode: 'insensitive' } },
          { teacher: { name: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where: Prisma.CourseWhereInput = { AND: and };
    const skip = (query.page - 1) * query.pageSize;

    let total: number;
    let rows: Prisma.CourseGetPayload<{ include: typeof listInclude }>[];
    let counts: Map<string, number>;
    if (query.sort === 'popular') {
      // Rank every match by students with access, then load just this page.
      const all = await this.prisma.course.findMany({ where, select: { id: true, publishedAt: true, title: true } });
      counts = await studentCountsByCourse(this.prisma, all.map((c) => c.id));
      const ranked = all.sort(
        (a, b) =>
          (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
          (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0) ||
          a.title.localeCompare(b.title),
      );
      const ids = ranked.slice(skip, skip + query.pageSize).map((c) => c.id);
      const loaded = await this.prisma.course.findMany({ where: { id: { in: ids } }, include: listInclude });
      const byId = new Map(loaded.map((c) => [c.id, c]));
      total = all.length;
      rows = ids.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
    } else {
      const orderBy: Record<Exclude<CatalogSort, 'popular'>, Prisma.CourseOrderByWithRelationInput[]> = {
        newest: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        price_low: [{ priceCents: 'asc' }, { title: 'asc' }],
        price_high: [{ priceCents: 'desc' }, { title: 'asc' }],
        title: [{ title: 'asc' }],
      };
      [total, rows] = await this.prisma.$transaction([
        this.prisma.course.count({ where }),
        this.prisma.course.findMany({ where, include: listInclude, orderBy: orderBy[query.sort], skip, take: query.pageSize }),
      ]);
      counts = await studentCountsByCourse(this.prisma, rows.map((c) => c.id));
    }
    const states = await this.viewerStates(actor, rows);
    return {
      items: rows.map((c) => toCatalog(c, states.get(c.id)!.course, counts.get(c.id) ?? 0)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /** "For my grade": subjects matching the student's grade, stream and medium, plus anything they own. */
  private async forStudent(studentId: string): Promise<Prisma.CourseWhereInput> {
    const me = await this.prisma.user.findUnique({ where: { id: studentId }, select: { level: true, stream: true, medium: true } });
    const match = me ? subjectsForStudent(me) : null;
    const mine: Prisma.CourseWhereInput[] = [
      { enrollments: { some: { studentId, ...activeEnrollment() } } },
      { units: { some: { enrollments: { some: { studentId, ...activeEnrollment() } } } } },
    ];
    return { AND: [{ OR: [...(match ? [match] : []), ...mine] }] };
  }

  async course(actor: RequestUser, courseId: string): Promise<CatalogCourseDetail> {
    await this.durations?.fillMissing(courseId);
    const course = await this.prisma.course.findFirst({ where: { id: courseId, isPublished: true }, include: listInclude });
    if (!course) throw notFound();
    const [states, counts, handouts, progress] = await Promise.all([
      this.viewerStates(actor, [course]),
      studentCountsByCourse(this.prisma, [course.id]),
      actor.role === 'STUDENT'
        ? this.prisma.handoutRequest.findMany({
            where: { studentId: actor.id, unit: { courseId: course.id } },
            select: { unitId: true, status: true, requestedAt: true, postedAt: true },
          })
        : [],
      this.lessonProgress(actor, course.units.flatMap((u) => u.lessons)),
    ]);
    const state = states.get(course.id)!;
    for (const h of handouts) {
      const unit = state.units.get(h.unitId);
      if (unit) {
        unit.handout = {
          status: h.status as HandoutStatus,
          requestedAt: h.requestedAt.toISOString(),
          postedAt: h.postedAt?.toISOString() ?? null,
        };
      }
    }
    return {
      ...toCatalog(course, state.course, counts.get(course.id) ?? 0),
      units: course.units.map((u) => ({
        id: u.id,
        title: u.title,
        number: u.position,
        priceCents: u.priceCents,
        hasHandout: u.hasHandout,
        viewer: state.units.get(u.id)!,
        lessons: u.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          isFreePreview: l.isFreePreview,
          hasVideo: !!l.youtubeVideoId,
          durationSeconds: l.durationSeconds,
          progress: progress.get(l.id) ?? null,
        })),
      })),
    };
  }

  /** The student's progress per lesson (empty for staff). */
  private async lessonProgress(actor: RequestUser, lessons: { id: string; durationSeconds: number | null }[]) {
    const out = new Map<string, LessonProgressInfo>();
    if (actor.role !== 'STUDENT' || lessons.length === 0) return out;
    const rows = await this.prisma.lessonProgress.findMany({
      where: { userId: actor.id, lessonId: { in: lessons.map((l) => l.id) } },
      select: { lessonId: true, watchedSeconds: true, completedAt: true },
    });
    const length = new Map(lessons.map((l) => [l.id, l.durationSeconds]));
    for (const r of rows) {
      const d = length.get(r.lessonId);
      const percent = r.completedAt ? 100 : d ? Math.min(100, Math.round((r.watchedSeconds / d) * 100)) : 0;
      out.set(r.lessonId, { percent, completed: !!r.completedAt });
    }
    return out;
  }

  /** The student's courses: the whole course or at least one unit bought. */
  async myCourses(actor: RequestUser): Promise<CatalogCourse[]> {
    const mine = { some: { studentId: actor.id, ...activeEnrollment() } };
    const rows = await this.prisma.course.findMany({
      where: { OR: [{ enrollments: mine }, { units: { some: { enrollments: mine } } }] },
      include: listInclude,
      orderBy: { title: 'asc' },
    });
    const [states, counts, done] = await Promise.all([
      this.viewerStates(actor, rows),
      studentCountsByCourse(this.prisma, rows.map((c) => c.id)),
      this.prisma.lessonProgress.findMany({
        where: { userId: actor.id, completedAt: { not: null }, lesson: { unit: { courseId: { in: rows.map((c) => c.id) } } } },
        select: { lessonId: true },
      }),
    ]);
    const completed = new Set(done.map((d) => d.lessonId));
    return rows.map((c) => {
      const state = states.get(c.id)!;
      return { ...toCatalog(c, state.course, counts.get(c.id) ?? 0), progress: courseProgress(c, state, completed) };
    });
  }

  /** Free courses: enroll straight away. Paid courses go through a payment. */
  async enrollFree(actor: RequestUser, courseId: string, ip?: string): Promise<CatalogCourseDetail> {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, isPublished: true } });
    if (!course) throw notFound();
    if (course.priceCents > 0) {
      throw new BadRequestException({ code: 'PAYMENT_REQUIRED', message: 'This subject needs a payment.' });
    }
    await this.prisma.enrollment.upsert({
      where: { studentId_courseId: { studentId: actor.id, courseId } },
      create: { studentId: actor.id, courseId },
      update: { expiresAt: null },
    });
    await this.audit.log({ action: 'enrollment.free', actorId: actor.id, targetType: 'Course', targetId: courseId, ip });
    return this.course(actor, courseId);
  }

  async isEnrolled(studentId: string, courseId: string): Promise<boolean> {
    const n = await this.prisma.enrollment.count({ where: { studentId, courseId, ...activeEnrollment() } });
    return n > 0;
  }

  /** Units of a course the student already has a paid enrollment for (not counting whole-course access). */
  async ownedUnitIds(studentId: string, courseId: string): Promise<Set<string>> {
    const rows = await this.prisma.enrollment.findMany({
      where: { studentId, unit: { courseId }, ...activeEnrollment() },
      select: { unitId: true },
    });
    return new Set(rows.map((r) => r.unitId).filter((id): id is string => !!id));
  }

  /** Grants one unit as part of a payment approval (same transaction). */
  async grantUnit(tx: Prisma.TransactionClient, studentId: string, unitId: string, paymentId: string) {
    const existing = await tx.enrollment.findUnique({ where: { studentId_unitId: { studentId, unitId } } });
    if (existing) {
      await tx.enrollment.update({ where: { id: existing.id }, data: { expiresAt: null, paymentId: existing.paymentId ?? paymentId } });
    } else {
      await tx.enrollment.create({ data: { studentId, unitId, paymentId } });
    }
  }

  /** Grants the whole course (every unit, including ones added later) as part of a payment approval. Lifetime access for now. */
  async grant(tx: Prisma.TransactionClient, studentId: string, courseId: string, paymentId: string) {
    const existing = await tx.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } } });
    if (existing) {
      await tx.enrollment.update({ where: { id: existing.id }, data: { expiresAt: null, paymentId: existing.paymentId ?? paymentId } });
    } else {
      await tx.enrollment.create({ data: { studentId, courseId, paymentId } });
    }
  }

  assertCanBuy(enrolled: boolean) {
    if (enrolled) throw new ConflictException({ code: 'ALREADY_ENROLLED', message: 'You already have this subject.' });
  }

  // ---------- viewer state ----------

  /**
   * What the viewer has, per course and per unit. A unit is owned when the student bought it,
   * bought the whole course, or it is free (price 0). A course counts as "enrolled" once every unit is owned.
   */
  private async viewerStates(actor: RequestUser, courses: CourseRow[]): Promise<Map<string, Viewer>> {
    const ids = courses.map((c) => c.id);
    const isStudent = actor.role === 'STUDENT';
    const [enrollments, payments] = isStudent
      ? await Promise.all([
          this.prisma.enrollment.findMany({
            where: {
              studentId: actor.id,
              ...activeEnrollment(),
              OR: [{ courseId: { in: ids } }, { unit: { courseId: { in: ids } } }],
            },
            select: { courseId: true, unitId: true },
          }),
          this.prisma.payment.findMany({
            where: { studentId: actor.id, courseId: { in: ids } },
            orderBy: { createdAt: 'desc' },
            select: { courseId: true, unitId: true, status: true, rejectReason: true },
          }),
        ])
      : [[], []];
    const wholeCourse = new Set(enrollments.map((e) => e.courseId).filter(Boolean));
    const boughtUnits = new Set(enrollments.map((e) => e.unitId).filter(Boolean));
    // Latest payment per course ("buy all") and per unit.
    const latest = new Map<string, (typeof payments)[number]>();
    for (const p of payments) {
      const key = p.unitId ? `u:${p.unitId}` : `c:${p.courseId}`;
      if (!latest.has(key)) latest.set(key, p);
    }

    const out = new Map<string, Viewer>();
    for (const c of courses) {
      const owns = (u: { id: string; priceCents: number }) =>
        isStudent && (wholeCourse.has(c.id) || boughtUnits.has(u.id) || u.priceCents === 0);
      const coursePay = latest.get(`c:${c.id}`);
      const units = new Map<string, ViewerUnitState>();
      for (const u of c.units) {
        const pay = latest.get(`u:${u.id}`);
        const status: ViewerUnitState['status'] = owns(u)
          ? 'owned'
          : pay?.status === 'PENDING_REVIEW' || coursePay?.status === 'PENDING_REVIEW'
            ? 'pending'
            : pay?.status === 'REJECTED'
              ? 'rejected'
              : 'none';
        units.set(u.id, { status, rejectReason: status === 'rejected' ? (pay?.rejectReason ?? null) : null, handout: null });
      }

      const owned = c.units.filter(owns);
      const notOwned = c.units.filter((u) => !owns(u));
      const allOwned = isStudent && (wholeCourse.has(c.id) || (c.units.length > 0 && notOwned.length === 0));
      const status: ViewerCourseState['status'] = allOwned
        ? 'enrolled'
        : coursePay?.status === 'PENDING_REVIEW'
          ? 'pending'
          : coursePay?.status === 'REJECTED'
            ? 'rejected'
            : 'none';
      const ownedIds = new Set(owned.map((u) => u.id));
      const first =
        c.units.flatMap((u) => u.lessons.filter((l) => l.youtubeVideoId && (ownedIds.has(u.id) || l.isFreePreview)))[0] ?? null;
      out.set(c.id, {
        course: {
          status,
          rejectReason: status === 'rejected' ? (coursePay?.rejectReason ?? null) : null,
          firstLessonId: first?.id ?? null,
          ownedUnitCount: owned.length,
          buyAllCents: bundlePriceCents(notOwned.map((u) => u.priceCents), c.discountPercent),
        },
        units,
      });
    }
    return out;
  }
}

function toCatalog(c: CourseRow, viewer: ViewerCourseState, enrolledCount: number): CatalogCourse {
  const paid = c.units.map((u) => u.priceCents).filter((p) => p > 0);
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    grade: c.grade,
    subject: c.subject,
    medium: c.medium as Medium | null,
    level: c.level as Level | null,
    stream: c.stream as Stream | null,
    priceCents: c.priceCents,
    unitsTotalCents: c.units.reduce((n, u) => n + u.priceCents, 0),
    discountPercent: c.discountPercent,
    fromUnitPriceCents: paid.length ? Math.min(...paid) : null,
    teacher: c.teacher,
    unitCount: c.units.length,
    lessonCount: c.units.reduce((n, u) => n + u.lessons.length, 0),
    durationSeconds: c.units.reduce((n, u) => n + u.lessons.reduce((m, l) => m + (l.durationSeconds ?? 0), 0), 0) || null,
    enrolledCount,
    viewer,
  };
}

/** Completed lessons out of the video lessons in the units the student has. */
function courseProgress(c: CourseRow, state: Viewer, completed: Set<string>): CourseProgress {
  const lessons = c.units
    .filter((u) => state.units.get(u.id)?.status === 'owned')
    .flatMap((u) => u.lessons.filter((l) => l.youtubeVideoId));
  const done = lessons.filter((l) => completed.has(l.id)).length;
  return {
    completedLessons: done,
    totalLessons: lessons.length,
    percent: lessons.length ? Math.round((done / lessons.length) * 100) : 0,
  };
}
