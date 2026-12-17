import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type Redis from 'ioredis';
import {
  isAdminRole,
  LESSON_COMPLETE_SHARE,
  type ContinueWatchingItem,
  type LearnLesson,
  type LessonAccess,
  type LessonProgressInfo,
  type PlaybackGrant,
  type PlaybackProgressInput,
  type PlaybackReportReason,
} from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { REDIS } from '../../database/redis.module';
import { AuditService } from '../audit/audit.service';
import { LessonDurationsService } from '../courses/lesson-durations.service';
import { maxGain, mergeRanges, percentWatched, readRanges, totalSeconds } from './watch-ranges';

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

/** Per grant, for progress: whose it is, which lesson, and when progress was last reported. */
interface GrantInfo {
  userId: string;
  lessonId: string;
  reportedAt: number;
}
/** A grant's progress record outlives the device slot, so a long pause still counts afterwards. */
const GRANT_TTL = 6 * 60 * 60;
/** Don't resume in the first or last few seconds; just start from the beginning. */
const RESUME_MIN_SECONDS = 5;
const RESUME_END_MARGIN = 15;
const CONTINUE_LIMIT = 4;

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
    // Optional so unit tests can build the service without it.
    @Optional() private readonly durations?: LessonDurationsService,
  ) {}

  async lesson(actor: RequestUser, lessonId: string): Promise<LearnLesson> {
    const lesson = await this.loadLesson(lessonId);
    const access = await this.accessFor(actor, lesson);
    if (!access) {
      // Students may see the outline of a published course they haven't bought (to know what's locked),
      // but staff-only/unpublished content stays hidden.
      if (!(actor.role === 'STUDENT' && lesson.unit.course.isPublished)) throw lessonNotFound();
    }

    await this.durations?.fillMissing(lesson.unit.courseId);
    const units = await this.prisma.unit.findMany({
      where: { courseId: lesson.unit.courseId },
      orderBy: { position: 'asc' },
      include: { lessons: { orderBy: { position: 'asc' } } },
    });
    const allLessons = units.flatMap((u) => u.lessons);
    const progress = await this.progressFor(actor, allLessons);
    const current = allLessons.find((l) => l.id === lesson.id);
    const fullAccess = access === 'staff' || (await this.enrolledInCourse(actor.id, lesson.unit.courseId));
    const enrolledUnits = fullAccess ? new Set<string>() : await this.enrolledUnitIds(actor.id, lesson.unit.courseId);

    return {
      lesson: {
        id: lesson.id,
        title: lesson.title,
        description: access ? lesson.description : null,
        hasVideo: !!lesson.youtubeVideoId,
        durationSeconds: current?.durationSeconds ?? lesson.durationSeconds,
        progress: progress.get(lesson.id) ?? null,
      },
      course: { id: lesson.unit.course.id, title: lesson.unit.course.title, teacherName: lesson.unit.course.teacher.name },
      units: units.map((u) => ({
        id: u.id,
        title: u.title,
        number: u.position,
        lessons: u.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          isFreePreview: l.isFreePreview,
          hasVideo: !!l.youtubeVideoId,
          durationSeconds: l.durationSeconds,
          progress: progress.get(l.id) ?? null,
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
      const info: GrantInfo = { userId: actor.id, lessonId, reportedAt: Date.now() };
      await this.redis.set(this.grantKey(playbackId), JSON.stringify(info), 'EX', GRANT_TTL);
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
      resumeAt: actor.role === 'STUDENT' ? await this.resumePoint(actor.id, lesson) : 0,
    };
  }

  /**
   * Keeps a student's playback alive and records what was watched since the last heartbeat.
   * 409 means another device took over: the player must stop. Progress sent with that last
   * heartbeat is still saved, since it was really watched.
   */
  async heartbeat(
    actor: RequestUser,
    playbackId: string,
    input: PlaybackProgressInput = {},
  ): Promise<LessonProgressInfo | null> {
    if (actor.role !== 'STUDENT') return null;
    const progress = await this.record(actor, playbackId, input);
    const current = await this.readActive(actor.id);
    if (current && current.playbackId !== playbackId) {
      throw new ConflictException({
        code: 'PLAYBACK_TAKEN_OVER',
        message: 'Playback moved to another device.',
      });
    }
    const value: ActivePlayback = current ?? { playbackId, sessionId: actor.sessionId, lessonId: '' };
    await this.redis.set(this.activeKey(actor.id), JSON.stringify(value), 'EX', PLAYBACK_TTL);
    return progress;
  }

  /** Lessons a student started but hasn't finished, most recent first. */
  async continueWatching(actor: RequestUser): Promise<ContinueWatchingItem[]> {
    if (actor.role !== 'STUDENT') return [];
    const rows = await this.prisma.lessonProgress.findMany({
      where: {
        userId: actor.id,
        completedAt: null,
        watchedSeconds: { gt: 0 },
        lesson: { youtubeVideoId: { not: null }, unit: { course: { isPublished: true } } },
      },
      orderBy: { lastWatchedAt: 'desc' },
      take: CONTINUE_LIMIT,
      include: {
        lesson: {
          select: {
            id: true,
            title: true,
            durationSeconds: true,
            unit: { select: { title: true, course: { select: { id: true, title: true } } } },
          },
        },
      },
    });
    return rows.map((r) => ({
      lessonId: r.lesson.id,
      lessonTitle: r.lesson.title,
      courseId: r.lesson.unit.course.id,
      courseTitle: r.lesson.unit.course.title,
      unitTitle: r.lesson.unit.title,
      percent: percentWatched(r.watchedSeconds, r.lesson.durationSeconds),
      positionSeconds: r.positionSeconds,
      durationSeconds: r.lesson.durationSeconds,
      lastWatchedAt: r.lastWatchedAt.toISOString(),
    }));
  }

  /**
   * Adds newly watched parts to the student's progress. Credit can't grow faster than real time
   * at the top playback speed, so claims of watching more than that are ignored.
   */
  private async record(
    actor: RequestUser,
    playbackId: string,
    input: PlaybackProgressInput,
  ): Promise<LessonProgressInfo | null> {
    const raw = await this.redis.get(this.grantKey(playbackId));
    const grant = raw ? (JSON.parse(raw) as GrantInfo) : null;
    if (!grant || grant.userId !== actor.id) return null;

    const now = Date.now();
    const elapsed = now - grant.reportedAt;
    await this.redis.set(this.grantKey(playbackId), JSON.stringify({ ...grant, reportedAt: now }), 'EX', GRANT_TTL);

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: grant.lessonId },
      select: { durationSeconds: true },
    });
    if (!lesson) return null;
    let duration = lesson.durationSeconds;
    if (!duration && input.duration && input.duration >= 1) {
      // No YouTube key (or lookup failed): trust the player's length once.
      duration = Math.round(input.duration);
      await this.prisma.lesson.updateMany({
        where: { id: grant.lessonId, durationSeconds: null },
        data: { durationSeconds: duration },
      });
    }

    const row = await this.prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId: actor.id, lessonId: grant.lessonId } },
    });
    if (!row && !input.ranges?.length && input.position === undefined) return null;

    const before = readRanges(row?.watched);
    let watched = mergeRanges(before, input.ranges ?? [], duration);
    if (totalSeconds(watched) - totalSeconds(before) > maxGain(elapsed)) watched = before;
    const watchedSeconds = totalSeconds(watched);
    const completedAt =
      row?.completedAt ?? (duration && watchedSeconds >= duration * LESSON_COMPLETE_SHARE ? new Date(now) : null);
    const positionSeconds =
      input.position !== undefined ? Math.round(Math.min(input.position, duration ?? input.position)) : (row?.positionSeconds ?? 0);

    const data = { watched, watchedSeconds, positionSeconds, completedAt, lastWatchedAt: new Date(now) };
    await this.prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId: actor.id, lessonId: grant.lessonId } },
      create: { userId: actor.id, lessonId: grant.lessonId, ...data },
      update: data,
    });
    return { percent: percentWatched(watchedSeconds, duration), completed: !!completedAt };
  }

  /** Where to start: last position, unless it's at the very start or end of the video. */
  private async resumePoint(userId: string, lesson: { id: string; durationSeconds: number | null }) {
    const row = await this.prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId: lesson.id } },
      select: { positionSeconds: true },
    });
    const at = row?.positionSeconds ?? 0;
    if (at < RESUME_MIN_SECONDS) return 0;
    if (lesson.durationSeconds && at > lesson.durationSeconds - RESUME_END_MARGIN) return 0;
    return at;
  }

  /** The student's progress per lesson; empty for staff. */
  private async progressFor(actor: RequestUser, lessons: { id: string; durationSeconds: number | null }[]) {
    const out = new Map<string, LessonProgressInfo>();
    if (actor.role !== 'STUDENT' || lessons.length === 0) return out;
    const rows = await this.prisma.lessonProgress.findMany({
      where: { userId: actor.id, lessonId: { in: lessons.map((l) => l.id) } },
      select: { lessonId: true, watchedSeconds: true, completedAt: true },
    });
    const duration = new Map(lessons.map((l) => [l.id, l.durationSeconds]));
    for (const r of rows) {
      out.set(r.lessonId, {
        percent: r.completedAt ? 100 : percentWatched(r.watchedSeconds, duration.get(r.lessonId) ?? null),
        completed: !!r.completedAt,
      });
    }
    return out;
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

  private grantKey(playbackId: string) {
    return `playback:grant:${playbackId}`;
  }

  private activeKey(userId: string) {
    return `playback:active:${userId}`;
  }

  private async readActive(userId: string): Promise<ActivePlayback | null> {
    const raw = await this.redis.get(this.activeKey(userId));
    return raw ? (JSON.parse(raw) as ActivePlayback) : null;
  }
}
