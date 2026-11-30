import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  isAdminRole,
  type CourseCreateInput,
  type CourseListQuery,
  type CourseSummary,
  type CourseUpdateInput,
  type LessonCreateInput,
  type LessonUpdateInput,
  type ManagedCourse,
  type Medium,
  type Paginated,
  type UnitInput,
} from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { YouTubeService } from './youtube.service';

const summaryInclude = {
  teacher: { select: { id: true, name: true } },
  units: { select: { _count: { select: { lessons: true } } } },
} satisfies Prisma.CourseInclude;

const managedInclude = {
  teacher: { select: { id: true, name: true } },
  units: {
    orderBy: { position: 'asc' },
    include: { lessons: { orderBy: { position: 'asc' } } },
  },
  _count: { select: { enrollments: true, payments: true } },
} satisfies Prisma.CourseInclude;

type SummaryRow = Prisma.CourseGetPayload<{ include: typeof summaryInclude }>;
type ManagedRow = Prisma.CourseGetPayload<{ include: typeof managedInclude }>;

const notFound = () => new NotFoundException({ code: 'COURSE_NOT_FOUND', message: 'Course not found' });

/**
 * Course authoring (courses → units → lessons).
 * - A teacher sees and edits only their own courses. Other teachers' courses look like 404s.
 * - Admins see every course and may unpublish one, but don't edit content.
 * - Publishing needs at least one lesson with a video. A course students have paid for
 *   can be unpublished (hidden from the catalogue) but not deleted.
 */
@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly youtube: YouTubeService,
  ) {}

  // ---------- courses ----------

  async list(actor: RequestUser, query: CourseListQuery): Promise<Paginated<CourseSummary>> {
    const where: Prisma.CourseWhereInput = {
      ...(isAdminRole(actor.role) ? {} : { teacherId: actor.id }),
      ...(query.status ? { isPublished: query.status === 'published' } : {}),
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
        include: summaryInclude,
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map(toSummary), total, page: query.page, pageSize: query.pageSize };
  }

  async get(actor: RequestUser, courseId: string): Promise<ManagedCourse> {
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, include: managedInclude });
    if (!course || !this.canView(actor, course.teacherId)) throw notFound();
    return toManaged(course, actor);
  }

  async create(actor: RequestUser, input: CourseCreateInput, ip?: string): Promise<ManagedCourse> {
    const course = await this.prisma.course.create({
      data: {
        teacherId: actor.id,
        title: input.title,
        description: input.description ?? null,
        grade: input.grade ?? null,
        subject: input.subject ?? null,
        medium: input.medium ?? null,
        priceCents: input.priceCents,
      },
    });
    await this.audit.log({ action: 'course.created', actorId: actor.id, targetType: 'Course', targetId: course.id, ip });
    return this.get(actor, course.id);
  }

  async update(actor: RequestUser, courseId: string, input: CourseUpdateInput): Promise<ManagedCourse> {
    await this.ownCourse(actor, courseId);
    await this.prisma.course.update({ where: { id: courseId }, data: input });
    return this.get(actor, courseId);
  }

  async setPublished(actor: RequestUser, courseId: string, isPublished: boolean, ip?: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course || !this.canView(actor, course.teacherId)) throw notFound();
    const isOwner = course.teacherId === actor.id;
    // Admins can take a course down, but only its teacher can put it up.
    if (!isOwner && (isPublished || !isAdminRole(actor.role))) {
      throw new ForbiddenException({ code: 'NOT_COURSE_OWNER', message: 'Only the course teacher can publish it' });
    }

    if (isPublished && !course.isPublished) {
      const playable = await this.prisma.lesson.count({
        where: { unit: { courseId }, youtubeVideoId: { not: null } },
      });
      if (playable === 0) {
        throw new BadRequestException({
          code: 'COURSE_EMPTY',
          message: 'Add at least one lesson with a video before publishing.',
        });
      }
    }

    if (isPublished !== course.isPublished) {
      await this.prisma.course.update({
        where: { id: courseId },
        data: { isPublished, ...(isPublished && !course.publishedAt ? { publishedAt: new Date() } : {}) },
      });
      await this.audit.log({
        action: isPublished ? 'course.published' : 'course.unpublished',
        actorId: actor.id,
        targetType: 'Course',
        targetId: courseId,
        metadata: isOwner ? undefined : { byAdmin: true, teacherId: course.teacherId },
        ip,
      });
    }
    return this.get(actor, courseId);
  }

  async remove(actor: RequestUser, courseId: string, ip?: string): Promise<void> {
    await this.ownCourse(actor, courseId);
    const [enrollments, payments] = await Promise.all([
      this.prisma.enrollment.count({ where: { courseId } }),
      this.prisma.payment.count({ where: { courseId } }),
    ]);
    if (enrollments + payments > 0) {
      throw new ConflictException({
        code: 'COURSE_HAS_STUDENTS',
        message: 'Students have paid for this course, so it can’t be deleted. Unpublish it instead.',
      });
    }
    await this.prisma.course.delete({ where: { id: courseId } });
    await this.audit.log({ action: 'course.deleted', actorId: actor.id, targetType: 'Course', targetId: courseId, ip });
  }

  // ---------- units ----------

  async addUnit(actor: RequestUser, courseId: string, input: UnitInput): Promise<ManagedCourse> {
    await this.ownCourse(actor, courseId);
    const last = await this.prisma.unit.aggregate({ where: { courseId }, _max: { position: true } });
    await this.prisma.unit.create({
      data: { courseId, title: input.title, position: (last._max.position ?? 0) + 1 },
    });
    return this.touchAndGet(actor, courseId);
  }

  async updateUnit(actor: RequestUser, unitId: string, input: UnitInput): Promise<ManagedCourse> {
    const unit = await this.ownUnit(actor, unitId);
    await this.prisma.unit.update({ where: { id: unitId }, data: { title: input.title } });
    return this.touchAndGet(actor, unit.courseId);
  }

  async removeUnit(actor: RequestUser, unitId: string): Promise<ManagedCourse> {
    const unit = await this.ownUnit(actor, unitId);
    const [enrollments, payments] = await Promise.all([
      this.prisma.enrollment.count({ where: { unitId } }),
      this.prisma.payment.count({ where: { unitId } }),
    ]);
    if (enrollments + payments > 0) {
      throw new ConflictException({ code: 'UNIT_HAS_STUDENTS', message: 'Students have paid for this unit.' });
    }
    await this.prisma.unit.delete({ where: { id: unitId } }); // lessons cascade
    return this.touchAndGet(actor, unit.courseId);
  }

  async reorderUnits(actor: RequestUser, courseId: string, ids: string[]): Promise<ManagedCourse> {
    await this.ownCourse(actor, courseId);
    const current = await this.prisma.unit.findMany({ where: { courseId }, select: { id: true } });
    assertSameSet(current.map((u) => u.id), ids);
    await this.prisma.$transaction(
      ids.map((id, i) => this.prisma.unit.update({ where: { id }, data: { position: i + 1 } })),
    );
    return this.touchAndGet(actor, courseId);
  }

  // ---------- lessons ----------

  async addLesson(actor: RequestUser, unitId: string, input: LessonCreateInput): Promise<ManagedCourse> {
    const unit = await this.ownUnit(actor, unitId);
    const videoId = input.youtubeUrl ?? null;
    if (videoId) await this.youtube.assertUsable(videoId);
    const last = await this.prisma.lesson.aggregate({ where: { unitId }, _max: { position: true } });
    await this.prisma.lesson.create({
      data: {
        unitId,
        title: input.title,
        description: input.description ?? null,
        youtubeVideoId: videoId,
        isFreePreview: input.isFreePreview ?? false,
        position: (last._max.position ?? 0) + 1,
      },
    });
    return this.touchAndGet(actor, unit.courseId);
  }

  async updateLesson(actor: RequestUser, lessonId: string, input: LessonUpdateInput): Promise<ManagedCourse> {
    const lesson = await this.ownLesson(actor, lessonId);
    const { youtubeUrl, ...rest } = input;
    if (youtubeUrl && youtubeUrl !== lesson.youtubeVideoId) await this.youtube.assertUsable(youtubeUrl);
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: { ...rest, ...(youtubeUrl !== undefined ? { youtubeVideoId: youtubeUrl } : {}) },
    });
    return this.touchAndGet(actor, lesson.unit.courseId);
  }

  async removeLesson(actor: RequestUser, lessonId: string): Promise<ManagedCourse> {
    const lesson = await this.ownLesson(actor, lessonId);
    await this.prisma.lesson.delete({ where: { id: lessonId } });
    return this.touchAndGet(actor, lesson.unit.courseId);
  }

  async reorderLessons(actor: RequestUser, unitId: string, ids: string[]): Promise<ManagedCourse> {
    const unit = await this.ownUnit(actor, unitId);
    const current = await this.prisma.lesson.findMany({ where: { unitId }, select: { id: true } });
    assertSameSet(current.map((l) => l.id), ids);
    await this.prisma.$transaction(
      ids.map((id, i) => this.prisma.lesson.update({ where: { id }, data: { position: i + 1 } })),
    );
    return this.touchAndGet(actor, unit.courseId);
  }

  // ---------- access helpers ----------

  private canView(actor: RequestUser, teacherId: string) {
    return teacherId === actor.id || isAdminRole(actor.role);
  }

  /** Content edits are owner-only. Routes are @Roles('TEACHER'), so foreign courses just 404. */
  private async ownCourse(actor: RequestUser, courseId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, select: { teacherId: true } });
    if (!course || course.teacherId !== actor.id) throw notFound();
    return course;
  }

  private async ownUnit(actor: RequestUser, unitId: string) {
    const unit = await this.prisma.unit.findUnique({
      where: { id: unitId },
      select: { id: true, courseId: true, course: { select: { teacherId: true } } },
    });
    if (!unit || unit.course.teacherId !== actor.id) {
      throw new NotFoundException({ code: 'UNIT_NOT_FOUND', message: 'Unit not found' });
    }
    return unit;
  }

  private async ownLesson(actor: RequestUser, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        youtubeVideoId: true,
        unit: { select: { courseId: true, course: { select: { teacherId: true } } } },
      },
    });
    if (!lesson || lesson.unit.course.teacherId !== actor.id) {
      throw new NotFoundException({ code: 'LESSON_NOT_FOUND', message: 'Lesson not found' });
    }
    return lesson;
  }

  /** Content changed → bump the course's updatedAt, then return the fresh tree. */
  private async touchAndGet(actor: RequestUser, courseId: string) {
    await this.prisma.course.update({ where: { id: courseId }, data: { updatedAt: new Date() } });
    return this.get(actor, courseId);
  }
}

function assertSameSet(current: string[], next: string[]) {
  const a = new Set(current);
  const b = new Set(next);
  if (a.size !== b.size || next.length !== b.size || [...a].some((id) => !b.has(id))) {
    throw new BadRequestException({
      code: 'REORDER_MISMATCH',
      message: 'The list changed while you were editing. Reload and try again.',
    });
  }
}

function toSummary(c: SummaryRow): CourseSummary {
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    grade: c.grade,
    subject: c.subject,
    medium: c.medium as Medium | null,
    priceCents: c.priceCents,
    isPublished: c.isPublished,
    publishedAt: c.publishedAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    teacher: c.teacher,
    unitCount: c.units.length,
    lessonCount: c.units.reduce((n, u) => n + u._count.lessons, 0),
  };
}

function toManaged(c: ManagedRow, actor: RequestUser): ManagedCourse {
  return {
    ...toSummary({ ...c, units: c.units.map((u) => ({ _count: { lessons: u.lessons.length } })) }),
    hasStudents: c._count.enrollments + c._count.payments > 0,
    canEdit: c.teacherId === actor.id,
    units: c.units.map((u) => ({
      id: u.id,
      title: u.title,
      position: u.position,
      lessons: u.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        description: l.description,
        position: l.position,
        isFreePreview: l.isFreePreview,
        youtubeVideoId: l.youtubeVideoId,
      })),
    })),
  };
}
