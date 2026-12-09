import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  CatalogCourse,
  CatalogCourseDetail,
  CatalogQuery,
  Medium,
  Stream,
  Level,
  Paginated,
  ViewerCourseState,
} from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';

const activeEnrollment = () => ({ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] });

const listInclude = {
  teacher: { select: { id: true, name: true } },
  _count: { select: { enrollments: { where: activeEnrollment() } } },
  units: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      title: true,
      lessons: {
        orderBy: { position: 'asc' },
        select: { id: true, title: true, isFreePreview: true, youtubeVideoId: true },
      },
    },
  },
} satisfies Prisma.CourseInclude;

type CourseRow = Prisma.CourseGetPayload<{ include: typeof listInclude }>;

const notFound = () => new NotFoundException({ code: 'COURSE_NOT_FOUND', message: 'Course not found' });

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
    const states = await this.viewerStates(actor, rows);
    return {
      items: rows.map((c) => toCatalog(c, states.get(c.id)!)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async course(actor: RequestUser, courseId: string): Promise<CatalogCourseDetail> {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, isPublished: true }, include: listInclude });
    if (!course) throw notFound();
    const state = (await this.viewerStates(actor, [course])).get(course.id)!;
    return {
      ...toCatalog(course, state),
      units: course.units.map((u) => ({
        id: u.id,
        title: u.title,
        lessons: u.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          isFreePreview: l.isFreePreview,
          hasVideo: !!l.youtubeVideoId,
        })),
      })),
    };
  }

  /** The student's courses with active access. */
  async myCourses(actor: RequestUser): Promise<CatalogCourse[]> {
    const rows = await this.prisma.course.findMany({
      where: { enrollments: { some: { studentId: actor.id, ...activeEnrollment() } } },
      include: listInclude,
      orderBy: { title: 'asc' },
    });
    const states = await this.viewerStates(actor, rows);
    return rows.map((c) => toCatalog(c, states.get(c.id)!));
  }

  /** Free courses: enroll straight away. Paid courses go through a payment. */
  async enrollFree(actor: RequestUser, courseId: string, ip?: string): Promise<CatalogCourseDetail> {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, isPublished: true } });
    if (!course) throw notFound();
    if (course.priceCents > 0) {
      throw new BadRequestException({ code: 'PAYMENT_REQUIRED', message: 'This course needs a payment.' });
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

  /** Grants access as part of a payment approval (same transaction). Lifetime access for now. */
  async grant(tx: Prisma.TransactionClient, studentId: string, courseId: string, paymentId: string) {
    const existing = await tx.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } } });
    if (existing) {
      await tx.enrollment.update({ where: { id: existing.id }, data: { expiresAt: null, paymentId: existing.paymentId ?? paymentId } });
    } else {
      await tx.enrollment.create({ data: { studentId, courseId, paymentId } });
    }
  }

  assertCanBuy(enrolled: boolean) {
    if (enrolled) throw new ConflictException({ code: 'ALREADY_ENROLLED', message: 'You already have this course.' });
  }

  // ---------- viewer state ----------

  private async viewerStates(actor: RequestUser, courses: CourseRow[]): Promise<Map<string, ViewerCourseState>> {
    const ids = courses.map((c) => c.id);
    const isStudent = actor.role === 'STUDENT';
    const [enrollments, payments] = isStudent
      ? await Promise.all([
          this.prisma.enrollment.findMany({
            where: { studentId: actor.id, courseId: { in: ids }, ...activeEnrollment() },
            select: { courseId: true },
          }),
          this.prisma.payment.findMany({
            where: { studentId: actor.id, courseId: { in: ids } },
            orderBy: { createdAt: 'desc' },
            select: { courseId: true, status: true, rejectReason: true },
          }),
        ])
      : [[], []];
    const enrolled = new Set(enrollments.map((e) => e.courseId));
    const latest = new Map<string, (typeof payments)[number]>();
    for (const p of payments) if (p.courseId && !latest.has(p.courseId)) latest.set(p.courseId, p);

    const out = new Map<string, ViewerCourseState>();
    for (const c of courses) {
      const pay = latest.get(c.id);
      const status: ViewerCourseState['status'] = enrolled.has(c.id)
        ? 'enrolled'
        : pay?.status === 'PENDING_REVIEW'
          ? 'pending'
          : pay?.status === 'REJECTED'
            ? 'rejected'
            : 'none';
      const lessons = c.units.flatMap((u) => u.lessons).filter((l) => l.youtubeVideoId);
      const first = status === 'enrolled' ? lessons[0] : lessons.find((l) => l.isFreePreview);
      out.set(c.id, {
        status,
        rejectReason: status === 'rejected' ? (pay?.rejectReason ?? null) : null,
        firstLessonId: first?.id ?? null,
      });
    }
    return out;
  }
}

function toCatalog(c: CourseRow, viewer: ViewerCourseState): CatalogCourse {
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
    teacher: c.teacher,
    unitCount: c.units.length,
    lessonCount: c.units.reduce((n, u) => n + u.lessons.length, 0),
    enrolledCount: c._count.enrollments,
    viewer,
  };
}
