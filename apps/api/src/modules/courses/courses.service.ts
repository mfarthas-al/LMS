import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  bundlePriceCents,
  subjectName,
  isExamLevel,
  isAdminRole,
  type CourseCreateInput,
  type CourseListQuery,
  type CourseSummary,
  type CourseUpdateInput,
  type LessonCreateInput,
  type LessonUpdateInput,
  type ManagedCourse,
  type Medium,
  type Stream,
  type Level,
  type Paginated,
  type UnitInput,
  type UnitUpdateInput,
} from '@lms/shared';
import { studentCountsByCourse } from '../../common/course-access';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LessonDurationsService } from './lesson-durations.service';
import { YouTubeService } from './youtube.service';


const summaryInclude = {
  teacher: { select: { id: true, name: true } },
  units: { select: { priceCents: true, _count: { select: { lessons: true } } } },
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

const notFound = () => new NotFoundException({ code: 'COURSE_NOT_FOUND', message: 'Subject not found' });

/** The course a change belongs to, for the activity trail. */
type CourseRef = { id: string; title: string; teacherId: string };
const courseRefSelect = { id: true, title: true, teacherId: true } as const;
type Details = Record<string, string | number | boolean | null>;

/**
 * Course authoring (courses → units → lessons).
 * - A teacher sees and edits only their own courses. Other teachers' courses look like 404s.
 * - Admins can do everything a teacher can, on any course, and also choose or change its teacher.
 * - Every change is written to the audit log with the actor, their role at the time and the
 *   course it belongs to, so admins can see who created, edited or published what.
 * - Publishing needs at least one lesson with a video. A course students have paid for
 *   can be unpublished (hidden from the catalogue) but not deleted.
 */
@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly youtube: YouTubeService,
    // Optional so unit tests can build the service without it.
    @Optional() private readonly durations?: LessonDurationsService,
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
    const counts = await studentCountsByCourse(this.prisma, rows.map((c) => c.id));
    return { items: rows.map((c) => toSummary(c, counts.get(c.id) ?? 0)), total, page: query.page, pageSize: query.pageSize };
  }

  async get(actor: RequestUser, courseId: string): Promise<ManagedCourse> {
    await this.durations?.fillMissing(courseId);
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, include: managedInclude });
    if (!course || !this.canView(actor, course.teacherId)) throw notFound();
    const enrolled = (await studentCountsByCourse(this.prisma, [courseId])).get(courseId) ?? 0;
    return toManaged(course, actor, enrolled);
  }

  async create(actor: RequestUser, input: CourseCreateInput, ip?: string): Promise<ManagedCourse> {
    let teacherId = actor.id;
    if (isAdminRole(actor.role)) {
      if (!input.teacherId) {
        throw new BadRequestException({ code: 'TEACHER_REQUIRED', message: 'Choose the teacher this subject belongs to.' });
      }
      teacherId = (await this.assertTeacher(input.teacherId)).id;
    }
    const course = await this.prisma.course.create({
      data: {
        teacherId,
        title: subjectName(input),
        description: input.description ?? null,
        grade: isExamLevel(input.level) ? (input.grade ?? null) : null,
        subject: input.subject,
        medium: input.medium,
        level: input.level,
        stream: input.level === 'AL' ? (input.stream ?? null) : null,
        priceCents: 0, // set from the unit prices as units are added
        discountPercent: input.discountPercent,
      },
    });
    await this.trail(actor, 'course.created', course, { targetType: 'Course', targetId: course.id }, {}, ip);
    return this.get(actor, course.id);
  }

  async update(actor: RequestUser, courseId: string, input: CourseUpdateInput, ip?: string): Promise<ManagedCourse> {
    const course = await this.ownCourse(actor, courseId);
    const { teacherId, ...fields } = input;

    if (teacherId !== undefined && teacherId !== course.teacherId) {
      if (!isAdminRole(actor.role)) {
        throw new ForbiddenException({ code: 'NOT_ADMIN', message: 'Only an admin can change the subject teacher.' });
      }
      const [from, to] = await Promise.all([
        this.prisma.user.findUnique({ where: { id: course.teacherId }, select: { name: true } }),
        this.assertTeacher(teacherId),
      ]);
      await this.prisma.course.update({ where: { id: courseId }, data: { teacherId: to.id } });
      await this.trail(
        actor,
        'course.teacher_changed',
        { ...course, teacherId: to.id },
        { targetType: 'Course', targetId: courseId },
        { fromTeacherName: from?.name ?? null, teacherName: to.name },
        ip,
      );
    }

    // Only A/L courses have a stream: clear it whenever the course is (or becomes) not A/L.
    if (fields.level !== undefined || fields.stream !== undefined) {
      const level =
        fields.level !== undefined
          ? fields.level
          : ((await this.prisma.course.findUnique({ where: { id: courseId }, select: { level: true } }))?.level as Level | null);
      if (level !== 'AL') fields.stream = null;
    }
    const changed = Object.keys(fields).filter((k) => fields[k as keyof typeof fields] !== undefined);
    if (changed.length > 0) {
      // The name follows subject, level, exam year and medium.
      let title: string | undefined;
      if (['subject', 'level', 'grade', 'medium'].some((k) => changed.includes(k))) {
        const cur = await this.prisma.course.findUnique({
          where: { id: courseId },
          select: { subject: true, level: true, grade: true, medium: true },
        });
        const subject = fields.subject ?? cur?.subject;
        const level = (fields.level ?? cur?.level) as Level | null | undefined;
        const grade = fields.grade !== undefined ? fields.grade : cur?.grade;
        const medium = (fields.medium ?? cur?.medium) as Medium | null | undefined;
        if (isExamLevel(level) && !grade) {
          throw new BadRequestException({
            code: 'EXAM_YEAR_REQUIRED',
            message: 'Enter the exam year',
            fieldErrors: { grade: ['Enter the exam year'] },
          });
        }
        if (level && !isExamLevel(level)) fields.grade = null;
        if (subject && level && medium) title = subjectName({ subject, level, grade, medium });
      }
      const updated = await this.prisma.course.update({
        where: { id: courseId },
        data: { ...fields, ...(title ? { title } : {}) },
        select: courseRefSelect,
      });
      if (fields.discountPercent !== undefined) await this.syncPrice(courseId);
      await this.trail(actor, 'course.updated', updated, { targetType: 'Course', targetId: courseId }, { fields: changed.join(', ') }, ip);
    }
    return this.get(actor, courseId);
  }

  async setPublished(actor: RequestUser, courseId: string, isPublished: boolean, ip?: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course || !this.canEdit(actor, course.teacherId)) throw notFound();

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
      await this.trail(
        actor,
        isPublished ? 'course.published' : 'course.unpublished',
        course,
        { targetType: 'Course', targetId: courseId },
        {},
        ip,
      );
      if (isPublished) await this.markLessonsPublished(courseId);
    }
    return this.get(actor, courseId);
  }

  async remove(actor: RequestUser, courseId: string, ip?: string): Promise<void> {
    const course = await this.ownCourse(actor, courseId);
    const [enrollments, payments] = await Promise.all([
      this.prisma.enrollment.count({ where: { courseId } }),
      this.prisma.payment.count({ where: { courseId } }),
    ]);
    if (enrollments + payments > 0) {
      throw new ConflictException({
        code: 'COURSE_HAS_STUDENTS',
        message: 'Students have paid for this subject, so it can’t be deleted. Unpublish it instead.',
      });
    }
    await this.prisma.course.delete({ where: { id: courseId } });
    await this.trail(actor, 'course.deleted', course, { targetType: 'Course', targetId: courseId }, {}, ip);
  }

  // ---------- units ----------

  async addUnit(actor: RequestUser, courseId: string, input: UnitInput, ip?: string): Promise<ManagedCourse> {
    const course = await this.ownCourse(actor, courseId);
    let number = input.number;
    if (number === undefined) {
      const last = await this.prisma.unit.aggregate({ where: { courseId }, _max: { position: true } });
      number = (last._max.position ?? 0) + 1;
    } else {
      await this.assertUnitNumberFree(courseId, number);
    }
    const unit = await this.prisma.unit.create({
      data: {
        courseId,
        title: input.title,
        priceCents: input.priceCents,
        hasHandout: input.hasHandout ?? false,
        position: number,
      },
    });
    await this.syncPrice(courseId);
    await this.trail(
      actor,
      'unit.created',
      course,
      { targetType: 'Unit', targetId: unit.id },
      { unitTitle: unit.title, unitNumber: unit.position, priceCents: unit.priceCents, ...(unit.hasHandout ? { hasHandout: true } : {}) },
      ip,
    );
    return this.touchAndGet(actor, courseId);
  }

  async updateUnit(actor: RequestUser, unitId: string, input: UnitUpdateInput, ip?: string): Promise<ManagedCourse> {
    const unit = await this.ownUnit(actor, unitId);
    const renumbered = input.number !== undefined && input.number !== unit.position;
    if (renumbered) await this.assertUnitNumberFree(unit.courseId, input.number!, unitId);
    await this.prisma.unit.update({
      where: { id: unitId },
      data: {
        ...(renumbered ? { position: input.number } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
        ...(input.hasHandout !== undefined ? { hasHandout: input.hasHandout } : {}),
      },
    });
    if (input.priceCents !== undefined && input.priceCents !== unit.priceCents) await this.syncPrice(unit.courseId);
    await this.trail(
      actor,
      'unit.updated',
      unit.course,
      { targetType: 'Unit', targetId: unitId },
      {
        fromUnitTitle: unit.title,
        unitTitle: input.title ?? unit.title,
        ...(renumbered ? { fromUnitNumber: unit.position, unitNumber: input.number } : {}),
        ...(input.priceCents !== undefined && input.priceCents !== unit.priceCents
          ? { fromPriceCents: unit.priceCents, priceCents: input.priceCents }
          : {}),
        ...(input.hasHandout !== undefined ? { hasHandout: input.hasHandout } : {}),
      },
      ip,
    );
    return this.touchAndGet(actor, unit.courseId);
  }

  async removeUnit(actor: RequestUser, unitId: string, ip?: string): Promise<ManagedCourse> {
    const unit = await this.ownUnit(actor, unitId);
    const [enrollments, payments] = await Promise.all([
      this.prisma.enrollment.count({ where: { unitId } }),
      this.prisma.payment.count({ where: { unitId } }),
    ]);
    if (enrollments + payments > 0) {
      throw new ConflictException({ code: 'UNIT_HAS_STUDENTS', message: 'Students have paid for this unit.' });
    }
    // Lessons cascade. The other units keep their numbers: they are the teacher's, not list places.
    await this.prisma.unit.delete({ where: { id: unitId } });
    await this.syncPrice(unit.courseId);
    await this.trail(actor, 'unit.deleted', unit.course, { targetType: 'Unit', targetId: unitId }, { unitTitle: unit.title }, ip);
    return this.touchAndGet(actor, unit.courseId);
  }

  /**
   * Older clients only: units are listed by their typed number now. The same set of numbers is
   * handed out again in the new order, so a course numbered 5, 8, 9 stays 5, 8, 9.
   */
  async reorderUnits(actor: RequestUser, courseId: string, ids: string[], ip?: string): Promise<ManagedCourse> {
    const course = await this.ownCourse(actor, courseId);
    const current = await this.prisma.unit.findMany({ where: { courseId }, select: { id: true, position: true } });
    assertSameSet(current.map((u) => u.id), ids);
    const numbers = current.map((u) => u.position).sort((a, b) => a - b);
    await this.prisma.$transaction(
      ids.map((id, i) => this.prisma.unit.update({ where: { id }, data: { position: numbers[i]! } })),
    );
    await this.trail(actor, 'unit.reordered', course, { targetType: 'Course', targetId: courseId }, {}, ip);
    return this.touchAndGet(actor, courseId);
  }

  // ---------- lessons ----------

  async addLesson(actor: RequestUser, unitId: string, input: LessonCreateInput, ip?: string): Promise<ManagedCourse> {
    const unit = await this.ownUnit(actor, unitId);
    const videoId = input.youtubeUrl ?? null;
    if (videoId) await this.youtube.assertUsable(videoId);
    const last = await this.prisma.lesson.aggregate({ where: { unitId }, _max: { position: true } });
    const lesson = await this.prisma.lesson.create({
      data: {
        unitId,
        title: input.title,
        description: input.description ?? null,
        youtubeVideoId: videoId,
        durationSeconds: (await this.durations?.lookup(videoId)) ?? null,
        isFreePreview: input.isFreePreview ?? false,
        position: (last._max.position ?? 0) + 1,
      },
    });
    await this.trail(
      actor,
      'lesson.created',
      unit.course,
      { targetType: 'Lesson', targetId: lesson.id },
      { unitTitle: unit.title, lessonTitle: lesson.title, hasVideo: !!videoId },
      ip,
    );
    await this.markLessonsPublished(unit.courseId);
    return this.touchAndGet(actor, unit.courseId);
  }

  async updateLesson(actor: RequestUser, lessonId: string, input: LessonUpdateInput, ip?: string): Promise<ManagedCourse> {
    const lesson = await this.ownLesson(actor, lessonId);
    const { youtubeUrl, ...rest } = input;
    if (youtubeUrl && youtubeUrl !== lesson.youtubeVideoId) await this.youtube.assertUsable(youtubeUrl);
    const videoChanged = youtubeUrl !== undefined && youtubeUrl !== lesson.youtubeVideoId;
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        ...rest,
        ...(videoChanged
          ? { youtubeVideoId: youtubeUrl, durationSeconds: (await this.durations?.lookup(youtubeUrl)) ?? null }
          : {}),
      },
    });
    await this.trail(
      actor,
      'lesson.updated',
      lesson.unit.course,
      { targetType: 'Lesson', targetId: lessonId },
      {
        unitTitle: lesson.unit.title,
        lessonTitle: input.title ?? lesson.title,
        ...(videoChanged ? { videoChanged: true, hasVideo: !!youtubeUrl } : {}),
      },
      ip,
    );
    await this.markLessonsPublished(lesson.unit.courseId);
    return this.touchAndGet(actor, lesson.unit.courseId);
  }

  /**
   * Stamp publishedAt on lessons students can now watch for the first time (they have a video and
   * the subject is published). Feeds the "new lesson" cards; later edits don't make a lesson new again.
   */
  private async markLessonsPublished(courseId: string) {
    await this.prisma.lesson.updateMany({
      where: {
        publishedAt: null,
        youtubeVideoId: { not: null },
        unit: { courseId, course: { isPublished: true } },
      },
      data: { publishedAt: new Date() },
    });
  }

  async removeLesson(actor: RequestUser, lessonId: string, ip?: string): Promise<ManagedCourse> {
    const lesson = await this.ownLesson(actor, lessonId);
    await this.prisma.lesson.delete({ where: { id: lessonId } });
    await this.renumberLessons(lesson.unit.id);
    await this.trail(
      actor,
      'lesson.deleted',
      lesson.unit.course,
      { targetType: 'Lesson', targetId: lessonId },
      { unitTitle: lesson.unit.title, lessonTitle: lesson.title },
      ip,
    );
    return this.touchAndGet(actor, lesson.unit.courseId);
  }

  async reorderLessons(actor: RequestUser, unitId: string, ids: string[], ip?: string): Promise<ManagedCourse> {
    const unit = await this.ownUnit(actor, unitId);
    const current = await this.prisma.lesson.findMany({ where: { unitId }, select: { id: true } });
    assertSameSet(current.map((l) => l.id), ids);
    await this.prisma.$transaction(
      ids.map((id, i) => this.prisma.lesson.update({ where: { id }, data: { position: i + 1 } })),
    );
    await this.trail(actor, 'lesson.reordered', unit.course, { targetType: 'Unit', targetId: unitId }, { unitTitle: unit.title }, ip);
    return this.touchAndGet(actor, unit.courseId);
  }

  // ---------- access helpers ----------

  private canView(actor: RequestUser, teacherId: string) {
    return teacherId === actor.id || isAdminRole(actor.role);
  }

  /** The owning teacher and admins may change content. Anyone else gets a 404. */
  private canEdit(actor: RequestUser, teacherId: string) {
    return teacherId === actor.id || isAdminRole(actor.role);
  }

  private async ownCourse(actor: RequestUser, courseId: string): Promise<CourseRef> {
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, select: courseRefSelect });
    if (!course || !this.canEdit(actor, course.teacherId)) throw notFound();
    return course;
  }

  private async ownUnit(actor: RequestUser, unitId: string) {
    const unit = await this.prisma.unit.findUnique({
      where: { id: unitId },
      select: { id: true, title: true, position: true, priceCents: true, courseId: true, course: { select: courseRefSelect } },
    });
    if (!unit || !this.canEdit(actor, unit.course.teacherId)) {
      throw new NotFoundException({ code: 'UNIT_NOT_FOUND', message: 'Unit not found' });
    }
    return unit;
  }

  private async ownLesson(actor: RequestUser, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        title: true,
        youtubeVideoId: true,
        unit: { select: { id: true, title: true, courseId: true, course: { select: courseRefSelect } } },
      },
    });
    if (!lesson || !this.canEdit(actor, lesson.unit.course.teacherId)) {
      throw new NotFoundException({ code: 'LESSON_NOT_FOUND', message: 'Lesson not found' });
    }
    return lesson;
  }

  /** A course can belong to an active teacher or admin account. */
  private async assertTeacher(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, role: true, isActive: true },
    });
    if (!user || !user.isActive || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      throw new BadRequestException({ code: 'INVALID_TEACHER', message: 'Choose an active teacher account.' });
    }
    return user;
  }

  /**
   * Writes a course change to the audit log. Saves the actor's role at the time and the course
   * it belongs to, so the trail still reads correctly if a role or title changes later.
   */
  private async trail(
    actor: RequestUser,
    action: string,
    course: CourseRef,
    target: { targetType: string; targetId: string },
    details: Details,
    ip?: string,
  ) {
    const actingForTeacher = course.teacherId !== actor.id;
    await this.audit.log({
      action,
      actorId: actor.id,
      ...target,
      metadata: {
        actorRole: actor.role,
        courseId: course.id,
        courseTitle: course.title,
        ...(actingForTeacher ? { teacherId: course.teacherId } : {}),
        ...details,
      },
      ip,
    });
  }

  /** Each unit number is used once per subject. */
  private async assertUnitNumberFree(courseId: string, number: number, exceptUnitId?: string) {
    const taken = await this.prisma.unit.findFirst({
      where: { courseId, position: number, ...(exceptUnitId ? { id: { not: exceptUnitId } } : {}) },
      select: { title: true },
    });
    if (taken) {
      throw new ConflictException({
        code: 'UNIT_NUMBER_TAKEN',
        message: `Unit ${number} already exists (“${taken.title}”). Pick another number.`,
      });
    }
  }

  /**
   * Lesson numbers are their places in the unit, so keep them 1, 2, 3... after a delete.
   * (Adding appends at max + 1; reordering writes 1..n.) Unit numbers are typed and never renumbered.
   */
  private async renumberLessons(unitId: string) {
    const rows = await this.prisma.lesson.findMany({ where: { unitId }, orderBy: { position: 'asc' }, select: { id: true, position: true } });
    const changes = rows.map((r, i) => ({ id: r.id, position: i + 1, old: r.position })).filter((r) => r.position !== r.old);
    if (changes.length === 0) return;
    await this.prisma.$transaction(
      changes.map((c) => this.prisma.lesson.update({ where: { id: c.id }, data: { position: c.position } })),
    );
  }

  /** Course price = all its units together, minus the "buy all" discount. Call after any price change. */
  private async syncPrice(courseId: string) {
    const course = await this.prisma.course.findUniqueOrThrow({
      where: { id: courseId },
      select: { discountPercent: true, units: { select: { priceCents: true } } },
    });
    await this.prisma.course.update({
      where: { id: courseId },
      data: { priceCents: bundlePriceCents(course.units.map((u) => u.priceCents), course.discountPercent) },
    });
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

function toSummary(c: SummaryRow, enrolledCount: number): CourseSummary {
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
    isPublished: c.isPublished,
    publishedAt: c.publishedAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    teacher: c.teacher,
    unitCount: c.units.length,
    lessonCount: c.units.reduce((n, u) => n + u._count.lessons, 0),
    enrolledCount,
  };
}

function toManaged(c: ManagedRow, actor: RequestUser, enrolledCount: number): ManagedCourse {
  return {
    ...toSummary({
      ...c,
      units: c.units.map((u) => ({ priceCents: u.priceCents, _count: { lessons: u.lessons.length } })),
    }, enrolledCount),
    hasStudents: c._count.enrollments + c._count.payments > 0,
    canEdit: c.teacherId === actor.id || isAdminRole(actor.role),
    canChangeTeacher: isAdminRole(actor.role),
    units: c.units.map((u) => ({
      id: u.id,
      title: u.title,
      position: u.position,
      priceCents: u.priceCents,
      hasHandout: u.hasHandout,
      lessons: u.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        description: l.description,
        position: l.position,
        isFreePreview: l.isFreePreview,
        youtubeVideoId: l.youtubeVideoId,
        durationSeconds: l.durationSeconds,
      })),
    })),
  };
}
