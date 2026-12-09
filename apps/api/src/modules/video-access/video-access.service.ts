import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type Redis from 'ioredis';
import { isAdminRole, type LearnLesson, type LessonAccess, type PlaybackGrant, type PlaybackReportReason } from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { REDIS } from '../../database/redis.module';
import { AuditService } from '../audit/audit.service';

/**
 * Clients ping this often; a grant with no ping for PLAYBACK_TTL is dropped. Short, so that
 * "Play here instead" stops the other device within a few seconds, and a closed or offline
 * device frees its slot quickly.
 */
const HEARTBEAT_SECONDS = 5;
const PLAYBACK_TTL = 20;

interface ActivePlayback {
  playbackId: string;
  sessionId: string;
  lessonId: string;
}

const lessonNotFound = () => new NotFoundException({ code: 'LESSON_NOT_FOUND', message: 'Lesson not found' });

/**
 * The only place a lesson's YouTube ID leaves the server.
 * - Students: course must be published, and they need an active enrollment or a free-preview lesson.
 * - The course's teacher and admins can always watch (shown as "staff").
 * - One playing device per student: starting elsewhere is refused unless takeOver, which stops the
 *   other device at its next heartbeat. Stops several people sharing one account at the same time.
 * - Every grant is audited, so a leaked recording's watermark can be matched to an account and time.
 */
@Injectable()
export class VideoAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async lesson(actor: RequestUser, lessonId: string): Promise<LearnLesson> {
    const lesson = await this.loadLesson(lessonId);
    const access = await this.accessFor(actor, lesson);
    if (!access) {
      // Students may see the outline of a published course they haven't bought (to know what's locked),
      // but staff-only/unpublished content stays hidden.
      if (!(actor.role === 'STUDENT' && lesson.unit.course.isPublished)) throw lessonNotFound();
    }

    const units = await this.prisma.unit.findMany({
      where: { courseId: lesson.unit.courseId },
      orderBy: { position: 'asc' },
      include: { lessons: { orderBy: { position: 'asc' } } },
    });
    const fullAccess = access === 'staff' || (await this.enrolledInCourse(actor.id, lesson.unit.courseId));
    const enrolledUnits = fullAccess ? new Set<string>() : await this.enrolledUnitIds(actor.id, lesson.unit.courseId);

    return {
      lesson: {
        id: lesson.id,
        title: lesson.title,
        description: access ? lesson.description : null,
        hasVideo: !!lesson.youtubeVideoId,
      },
      course: { id: lesson.unit.course.id, title: lesson.unit.course.title, teacherName: lesson.unit.course.teacher.name },
      units: units.map((u) => ({
        id: u.id,
        title: u.title,
        lessons: u.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          isFreePreview: l.isFreePreview,
          hasVideo: !!l.youtubeVideoId,
          locked: !(fullAccess || enrolledUnits.has(u.id) || u.priceCents === 0 || l.isFreePreview),
        })),
      })),
      access: access ?? 'locked',
    };
  }

  async start(actor: RequestUser, lessonId: string, takeOver: boolean, ip?: string): Promise<PlaybackGrant> {
    const lesson = await this.loadLesson(lessonId);
    const access = await this.accessFor(actor, lesson);
    if (!access) {
      throw new ForbiddenException({ code: 'NOT_ENROLLED', message: 'Buy this unit to watch this lesson.' });
    }
    if (!lesson.youtubeVideoId) {
      throw new NotFoundException({ code: 'NO_VIDEO', message: 'This lesson has no video yet.' });
    }

    const playbackId = randomBytes(16).toString('hex');
    if (actor.role === 'STUDENT') {
      const key = this.activeKey(actor.id);
      const current = await this.readActive(actor.id);
      if (current && current.sessionId !== actor.sessionId && !takeOver) {
        throw new ConflictException({
          code: 'PLAYING_ELSEWHERE',
          message: 'You are watching on another device. Play here instead to stop it there.',
        });
      }
      const value: ActivePlayback = { playbackId, sessionId: actor.sessionId, lessonId };
      await this.redis.set(key, JSON.stringify(value), 'EX', PLAYBACK_TTL);
    }

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { name: true, email: true, phone: true },
    });
    await this.audit.log({
      action: 'video.play',
      actorId: actor.id,
      targetType: 'Lesson',
      targetId: lessonId,
      metadata: { playbackId, access, takeOver },
      ip,
    });

    return {
      playbackId,
      videoId: lesson.youtubeVideoId,
      watermark: [user.name, user.phone ?? user.email, `ID ${actor.id.slice(-8).toUpperCase()}`],
      heartbeatSeconds: HEARTBEAT_SECONDS,
    };
  }

  /** Keeps a student's playback alive. 409 means another device took over: the player must stop. */
  async heartbeat(actor: RequestUser, playbackId: string): Promise<void> {
    if (actor.role !== 'STUDENT') return;
    const current = await this.readActive(actor.id);
    if (current && current.playbackId !== playbackId) {
      throw new ConflictException({
        code: 'PLAYBACK_TAKEN_OVER',
        message: 'Playback moved to another device.',
      });
    }
    const value: ActivePlayback = current ?? { playbackId, sessionId: actor.sessionId, lessonId: '' };
    await this.redis.set(this.activeKey(actor.id), JSON.stringify(value), 'EX', PLAYBACK_TTL);
  }

  async stop(actor: RequestUser, playbackId: string): Promise<void> {
    const current = await this.readActive(actor.id);
    if (current?.playbackId === playbackId) await this.redis.del(this.activeKey(actor.id));
  }

  /** The player reports attempts to remove the watermark or reach into the player. */
  async report(actor: RequestUser, playbackId: string, reason: PlaybackReportReason, ip?: string) {
    await this.stop(actor, playbackId);
    await this.audit.log({ action: 'video.tamper', actorId: actor.id, metadata: { playbackId, reason }, ip });
  }

  // ---------- helpers ----------

  private async loadLesson(lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        unit: {
          select: {
            id: true,
            courseId: true,
            priceCents: true,
            course: {
              select: { id: true, title: true, isPublished: true, teacherId: true, teacher: { select: { name: true } } },
            },
          },
        },
      },
    });
    if (!lesson) throw lessonNotFound();
    return lesson;
  }

  private async accessFor(
    actor: RequestUser,
    lesson: Awaited<ReturnType<VideoAccessService['loadLesson']>>,
  ): Promise<LessonAccess | null> {
    const course = lesson.unit.course;
    if (isAdminRole(actor.role) || course.teacherId === actor.id) return 'staff';
    if (actor.role !== 'STUDENT' || !course.isPublished) return null;
    if (lesson.unit.priceCents === 0) return 'enrolled'; // free unit: open to every student
    const enrolled = await this.prisma.enrollment.count({
      where: {
        studentId: actor.id,
        OR: [{ courseId: course.id }, { unitId: lesson.unit.id }],
        AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }],
      },
    });
    if (enrolled > 0) return 'enrolled';
    return lesson.isFreePreview ? 'free_preview' : null;
  }

  private async enrolledInCourse(studentId: string, courseId: string) {
    const n = await this.prisma.enrollment.count({
      where: { studentId, courseId, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    });
    return n > 0;
  }

  private async enrolledUnitIds(studentId: string, courseId: string) {
    const rows = await this.prisma.enrollment.findMany({
      where: {
        studentId,
        unit: { courseId },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { unitId: true },
    });
    return new Set(rows.map((r) => r.unitId).filter((id): id is string => !!id));
  }

  private activeKey(userId: string) {
    return `playback:active:${userId}`;
  }

  private async readActive(userId: string): Promise<ActivePlayback | null> {
    const raw = await this.redis.get(this.activeKey(userId));
    return raw ? (JSON.parse(raw) as ActivePlayback) : null;
  }
}
