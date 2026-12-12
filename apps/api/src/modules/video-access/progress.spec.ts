import type Redis from 'ioredis';
import type { RequestUser } from '../../common/types/request-user';
import type { PrismaService } from '../../database/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { parseIsoDuration } from '../courses/youtube.service';
import { VideoAccessService } from './video-access.service';

const student: RequestUser = { id: 's1', role: 'STUDENT', mustChangePassword: false, sessionId: 'sess' };
const teacher: RequestUser = { id: 't1', role: 'TEACHER', mustChangePassword: false, sessionId: 'sess' };

type Row = { watched: unknown; watchedSeconds: number; positionSeconds: number; completedAt: Date | null } | null;

/** A video of `duration` seconds; the grant was issued `elapsedMs` ago. */
function setup(opts: { duration?: number | null; row?: Row; elapsedMs?: number; grantUser?: string }) {
  const store = new Map<string, string>();
  store.set(
    'playback:grant:p1',
    JSON.stringify({ userId: opts.grantUser ?? 's1', lessonId: 'l1', reportedAt: Date.now() - (opts.elapsedMs ?? 5000) }),
  );
  const redis = {
    get: jest.fn(async (k: string) => store.get(k) ?? null),
    set: jest.fn(async (k: string, v: string) => void store.set(k, v)),
  };
  const prisma = {
    lesson: {
      findUnique: jest.fn(async () => ({ durationSeconds: opts.duration === undefined ? 600 : opts.duration })),
      updateMany: jest.fn(),
    },
    lessonProgress: {
      findUnique: jest.fn(async () => opts.row ?? null),
      upsert: jest.fn(),
    },
  };
  const service = new VideoAccessService(
    prisma as unknown as PrismaService,
    { log: jest.fn() } as unknown as AuditService,
    redis as unknown as Redis,
  );
  const saved = () => (prisma.lessonProgress.upsert.mock.calls[0] as unknown as [{ update: Record<string, unknown> }])[0].update;
  return { service, prisma, saved };
}

describe('lesson progress', () => {
  it('records the parts actually played and the position', async () => {
    const { service, saved } = setup({});
    const res = await service.heartbeat(student, 'p1', { position: 10, ranges: [[0, 10]] });
    expect(res).toEqual({ percent: 2, completed: false });
    expect(saved()).toMatchObject({ watched: [[0, 10]], watchedSeconds: 10, positionSeconds: 10, completedAt: null });
  });

  it('skipping to the end does not count as watching', async () => {
    const { service, saved } = setup({ row: { watched: [[0, 10]], watchedSeconds: 10, positionSeconds: 10, completedAt: null } });
    await service.heartbeat(student, 'p1', { position: 598, ranges: [[595, 598]] });
    expect(saved()).toMatchObject({ watchedSeconds: 13, positionSeconds: 598, completedAt: null });
  });

  it('ignores claims of watching faster than twice real time', async () => {
    const { service, saved } = setup({ elapsedMs: 5000 });
    await service.heartbeat(student, 'p1', { position: 600, ranges: [[0, 600]] });
    expect(saved()).toMatchObject({ watched: [], watchedSeconds: 0, completedAt: null });
  });

  it('completes the lesson at 90% watched, and it stays complete', async () => {
    const { service, saved } = setup({
      row: { watched: [[0, 535]], watchedSeconds: 535, positionSeconds: 535, completedAt: null },
    });
    const res = await service.heartbeat(student, 'p1', { position: 540, ranges: [[535, 540]] });
    expect(res).toEqual({ percent: 90, completed: true });
    expect(saved().completedAt).toBeInstanceOf(Date);

    const done = new Date('2026-12-01');
    const again = setup({ row: { watched: [[0, 540]], watchedSeconds: 540, positionSeconds: 30, completedAt: done } });
    await again.service.heartbeat(student, 'p1', { position: 35, ranges: [[30, 35]] });
    expect(again.saved().completedAt).toBe(done);
  });

  it('uses the player length when the lesson has none yet', async () => {
    const { service, prisma } = setup({ duration: null });
    const res = await service.heartbeat(student, 'p1', { position: 5, duration: 100.4, ranges: [[0, 5]] });
    expect(prisma.lesson.updateMany).toHaveBeenCalledWith({
      where: { id: 'l1', durationSeconds: null },
      data: { durationSeconds: 100 },
    });
    expect(res).toEqual({ percent: 5, completed: false });
  });

  it("can't record progress on someone else's playback, and staff aren't tracked", async () => {
    const other = setup({ grantUser: 'someone-else' });
    expect(await other.service.heartbeat(student, 'p1', { position: 5, ranges: [[0, 5]] })).toBeNull();
    expect(other.prisma.lessonProgress.upsert).not.toHaveBeenCalled();

    const staff = setup({});
    expect(await staff.service.heartbeat(teacher, 'p1', { position: 5, ranges: [[0, 5]] })).toBeNull();
    expect(staff.prisma.lessonProgress.upsert).not.toHaveBeenCalled();
  });

  it('reads YouTube lengths', () => {
    expect(parseIsoDuration('PT1H2M3S')).toBe(3723);
    expect(parseIsoDuration('PT45S')).toBe(45);
    expect(parseIsoDuration('P1DT1M')).toBe(86460);
    expect(parseIsoDuration('P0D')).toBeNull();
    expect(parseIsoDuration('nonsense')).toBeNull();
  });
});
