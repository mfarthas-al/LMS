import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  bundlePriceCents,
  type CatalogCourse,
  type CatalogCourseDetail,
  type CatalogQuery,
  type Medium,
  type Stream,
  type Level,
  type Paginated,
  type ViewerCourseState,
  type ViewerUnitState,
} from '@lms/shared';
import { activeEnrollment, studentCountsByCourse } from '../../common/course-access';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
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
      lessons: {
        orderBy: { position: 'asc' },
        select: { id: true, title: true, isFreePreview: true, youtubeVideoId: true },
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
  ) {}

  async catalog(actor: RequestUser, query: CatalogQuery): Promise<Paginated<CatalogCourse>> {
    const where: Prisma.CourseWhereInput = {
      isPublished: true,
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { subject: { contains: query.search, mode: 'insensitive' } },
              { grade: { contains: query.search, mode: 'insensitive' } },
              { teacher: { name: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({
        where,
        include: listInclude,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    const [states, counts] = await Promise.all([
      this.viewerStates(actor, rows),
      studentCountsByCourse(this.prisma, rows.map((c) => c.id)),
    ]);
    return {
      items: rows.map((c) => toCatalog(c, states.get(c.id)!.course, counts.get(c.id) ?? 0)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async course(actor: RequestUser, courseId: string): Promise<CatalogCourseDetail> {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, isPublished: true }, include: listInclude });
    if (!course) throw notFound();
    const [states, counts] = await Promise.all([
      this.viewerStates(actor, [course]),
      studentCountsByCourse(this.prisma, [course.id]),
    ]);
    const state = states.get(course.id)!;
    return {
      ...toCatalog(course, state.course, counts.get(course.id) ?? 0),
      units: course.units.map((u) => ({
        id: u.id,
        title: u.title,
        number: u.position,
        priceCents: u.priceCents,
        viewer: state.units.get(u.id)!,
        lessons: u.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          isFreePreview: l.isFreePreview,
          hasVideo: !!l.youtubeVideoId,
        })),
      })),
    };
  }

  /** The student's courses: the whole course or at least one unit bought. */
  async myCourses(actor: RequestUser): Promise<CatalogCourse[]> {
    const mine = { some: { studentId: actor.id, ...activeEnrollment() } };
    const rows = await this.prisma.course.findMany({
      where: { OR: [{ enrollments: mine }, { units: { some: { enrollments: mine } } }] },
      include: listInclude,
      orderBy: { title: 'asc' },
    });
    const [states, counts] = await Promise.all([
      this.viewerStates(actor, rows),
      studentCountsByCourse(this.prisma, rows.map((c) => c.id)),
    ]);
    return rows.map((c) => toCatalog(c, states.get(c.id)!.course, counts.get(c.id) ?? 0));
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
        units.set(u.id, { status, rejectReason: status === 'rejected' ? (pay?.rejectReason ?? null) : null });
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
    enrolledCount,
    viewer,
  };
}
