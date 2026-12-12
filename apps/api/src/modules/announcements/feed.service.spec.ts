import { announcementSchema } from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import type { PrismaService } from '../../database/prisma.service';
import { audienceWhere } from './announcements.service';
import { FeedService } from './feed.service';

const NOW = new Date('2026-12-10T10:00:00Z');
const student: RequestUser = { id: 's1', role: 'STUDENT', mustChangePassword: false, sessionId: 'x' };
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

function lesson(id: string, courseId: string, publishedAt: Date, unit = 1, pos = 1, coursePublishedAt = daysAgo(100)) {
  return {
    id,
    title: `Lesson ${id}`,
    position: pos,
    publishedAt,
    unit: {
      position: unit,
      course: { id: courseId, title: `Subject ${courseId}`, publishedAt: coursePublishedAt, teacher: { name: 'Nimal' } },
    },
  };
}

function setup(opts: {
  level?: string | null;
  owned?: string[];
  dismissed?: { key: string; dismissedAt: Date }[];
  lessons?: ReturnType<typeof lesson>[];
}) {
  const prisma = {
    user: { findUnique: jest.fn(async () => ({ level: opts.level ?? null, stream: null })) },
    enrollment: { findMany: jest.fn(async () => (opts.owned ?? []).map((courseId) => ({ courseId, unit: null }))) },
    feedDismissal: { findMany: jest.fn(async () => opts.dismissed ?? []), upsert: jest.fn() },
    lesson: { findMany: jest.fn(async () => opts.lessons ?? []) },
    announcement: { findMany: jest.fn(async () => []) },
  };
  return { service: new FeedService(prisma as unknown as PrismaService), prisma };
}

describe('FeedService — new lesson cards', () => {
  it('groups new lessons per subject, newest first, with unit.lesson numbers', async () => {
    const { service } = setup({
      level: 'OL',
      lessons: [lesson('a', 'geo', daysAgo(1), 1, 2), lesson('b', 'geo', daysAgo(2), 1, 1), lesson('c', 'eng', daysAgo(3), 3, 4)],
    });
    const feed = await service.feed(student, NOW);
    expect(feed.newLessons.map((g) => [g.course.id, g.total])).toEqual([
      ['geo', 2],
      ['eng', 1],
    ]);
    expect(feed.newLessons[1]!.lessons[0]!.number).toBe('3.4');
  });

  it('marks a subject published inside the window as a new subject', async () => {
    const { service } = setup({ level: 'OL', lessons: [lesson('a', 'geo', daysAgo(1), 1, 1, daysAgo(1))] });
    const [g] = (await service.feed(student, NOW)).newLessons;
    expect(g!.isNewSubject).toBe(true);
  });

  it('a closed card only comes back for lessons published after it was closed', async () => {
    const { service } = setup({
      level: 'OL',
      dismissed: [{ key: 'course:geo', dismissedAt: daysAgo(2) }],
      lessons: [lesson('new', 'geo', daysAgo(1)), lesson('old', 'geo', daysAgo(3))],
    });
    const [g] = (await service.feed(student, NOW)).newLessons;
    expect(g!.total).toBe(1);
    expect(g!.lessons[0]!.id).toBe('new');
  });

  it('a student with no level and nothing owned gets no lesson cards (and no query)', async () => {
    const { service, prisma } = setup({ level: null });
    expect((await service.feed(student, NOW)).newLessons).toEqual([]);
    expect(prisma.lesson.findMany).not.toHaveBeenCalled();
  });

  it('puts subjects the student owns first', async () => {
    const { service } = setup({
      level: 'OL',
      owned: ['eng'],
      lessons: [lesson('a', 'geo', daysAgo(1)), lesson('b', 'eng', daysAgo(5))],
    });
    const feed = await service.feed(student, NOW);
    expect(feed.newLessons.map((g) => [g.course.id, g.owned])).toEqual([
      ['eng', true],
      ['geo', false],
    ]);
  });
});

describe('announcement audience', () => {
  it('students see everyone-posts plus their level and stream', () => {
    expect(audienceWhere('AL', 'BIO_SCIENCE')).toEqual({
      OR: [
        { audienceLevel: null },
        { audienceLevel: 'AL', OR: [{ audienceStream: null }, { audienceStream: 'BIO_SCIENCE' }] },
      ],
    });
    expect(audienceWhere(null, null)).toEqual({ OR: [{ audienceLevel: null }] });
  });

  it('a seminar needs a date and time; streams only go with A/L', () => {
    const base = { title: 'Revision seminar', body: 'Bring past papers' };
    expect(announcementSchema.safeParse({ ...base, kind: 'SEMINAR' }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, kind: 'SEMINAR', eventAt: '2026-12-14T13:30:00.000Z' }).success).toBe(true);
    expect(announcementSchema.safeParse({ ...base, audienceLevel: 'OL', audienceStream: 'ARTS' }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, kind: 'SEMINAR', eventAt: '2026-12-14T13:30:00.000Z', joinUrl: 'zoom.us/j/1' }).success).toBe(false);
  });
});
