import { effectiveShare, teacherCut } from '@lms/shared';
import type { PrismaService } from '../../database/prisma.service';
import type { AuditService } from '../audit/audit.service';
import type { StorageService } from '../storage/storage.service';
import { chartMonths, dayKey, monthKey, rangeFilter } from './dates';
import { FinanceService } from './finance.service';
import { shareSnapshot } from './share';

const at = (d: string) => new Date(`${d}T10:00:00+05:30`);

type Pay = { id: string; status: string; amountCents: number; teacherId: string | null; teacherShareCents: number | null; courseId: string; studentId: string; reviewedAt: Date };
type Payout = { teacherId: string; amountCents: number; paidOn: Date };
type Range = { gte?: Date; lt?: Date };
/** The parts of Prisma's where clauses the fake understands. */
type Where = { status?: string; teacherId?: unknown; reviewedAt?: Range; paidOn?: Range; spentOn?: Range };
type Args = { where?: Where };

/** Minimal stand-in for the queries FinanceService makes: filters on status, teacherId and dates. */
function fakeDb(data: { payments: Pay[]; payouts: Payout[]; expenses: { amountCents: number; spentOn: Date }[] }) {
  const inRange = (d: Date, f?: { gte?: Date; lt?: Date }) => !f || ((!f.gte || d >= f.gte) && (!f.lt || d < f.lt));
  const payWhere = (w: Where = {}) =>
    data.payments.filter(
      (p) =>
        (!w.status || p.status === w.status) &&
        (w.teacherId === undefined || (typeof w.teacherId === 'string' ? p.teacherId === w.teacherId : p.teacherId !== null)) &&
        inRange(p.reviewedAt, w.reviewedAt),
    );
  const outWhere = (w: Where = {}) =>
    data.payouts.filter((p) => (typeof w.teacherId !== 'string' || p.teacherId === w.teacherId) && inRange(p.paidOn, w.paidOn));
  const total = (rows: object[], key: string) =>
    rows.reduce((n, r) => n + Number((r as Record<string, unknown>)[key] ?? 0), 0);
  const group = <T extends { teacherId: string | null }>(rows: T[], key: string) =>
    [...new Set(rows.map((r) => r.teacherId))].map((id) => ({
      teacherId: id,
      _sum: { [key]: total(rows.filter((r) => r.teacherId === id), key) },
    }));
  return {
    payment: {
      findMany: async ({ where }: Args) => payWhere(where),
      aggregate: async ({ where }: Args) => {
        const rows = payWhere(where);
        return { _sum: { amountCents: total(rows, 'amountCents'), teacherShareCents: total(rows, 'teacherShareCents') } };
      },
      groupBy: async ({ where }: Args) => group(payWhere(where), 'teacherShareCents'),
    },
    teacherPayout: {
      aggregate: async ({ where }: Args) => ({ _sum: { amountCents: total(outWhere(where), 'amountCents') } }),
      groupBy: async ({ where }: Args) => group(outWhere(where), 'amountCents'),
    },
    expense: {
      aggregate: async ({ where }: Args) => ({
        _sum: { amountCents: total(data.expenses.filter((e) => inRange(e.spentOn, where?.spentOn)), 'amountCents') },
      }),
      findMany: async ({ where }: Args) => data.expenses.filter((e) => inRange(e.spentOn, where?.spentOn)),
    },
    user: {
      findMany: async () => [
        { id: 't1', name: 'Nimal', sharePercent: null, _count: { coursesTaught: 1 } },
        { id: 't2', name: 'Kasun', sharePercent: 75, _count: { coursesTaught: 1 } },
      ],
      findUniqueOrThrow: async () => ({ sharePercent: null }),
    },
    course: {
      findMany: async ({ where }: Args = {}) =>
        [
          { id: 'c1', title: 'Maths', teacherSharePercent: null, teacher: { name: 'Nimal', sharePercent: null }, teacherId: 't1' },
          { id: 'c2', title: 'Accounting', teacherSharePercent: null, teacher: { name: 'Kasun', sharePercent: 75 }, teacherId: 't2' },
        ].filter((c) => !where?.teacherId || c.teacherId === where.teacherId),
    },
  };
}

// Nimal (80%): two payments of 3,000 and 4,000; Kasun (75%): one of 2,000. One slip still in review.
const payments: Pay[] = [
  { id: 'p1', status: 'SUCCESS', amountCents: 300000, teacherId: 't1', teacherShareCents: 240000, courseId: 'c1', studentId: 's1', reviewedAt: at('2026-11-05') },
  { id: 'p2', status: 'SUCCESS', amountCents: 400000, teacherId: 't1', teacherShareCents: 320000, courseId: 'c1', studentId: 's2', reviewedAt: at('2026-12-02') },
  { id: 'p3', status: 'SUCCESS', amountCents: 200000, teacherId: 't2', teacherShareCents: 150000, courseId: 'c2', studentId: 's1', reviewedAt: at('2026-12-03') },
  { id: 'p4', status: 'PENDING_REVIEW', amountCents: 999900, teacherId: null, teacherShareCents: null, courseId: 'c1', studentId: 's3', reviewedAt: at('2026-12-04') },
];
const payouts: Payout[] = [
  { teacherId: 't1', amountCents: 400000, paidOn: at('2026-12-01') },
  { teacherId: 't1', amountCents: -50000, paidOn: at('2026-12-05') }, // correction
  { teacherId: 't2', amountCents: 150000, paidOn: at('2026-12-06') },
];
const expenses = [{ amountCents: 30000, spentOn: at('2026-12-01') }];

function service() {
  const db = fakeDb({ payments, payouts, expenses });
  return new FinanceService(db as unknown as PrismaService, { log: jest.fn() } as unknown as AuditService, {} as StorageService);
}

describe('finance numbers (the proposal’s acceptance checks)', () => {
  it('gross is approved payments only; commission, profit and dues add up', async () => {
    const o = await service().overview({});
    expect(o.grossCents).toBe(900000); // the slip in review is not income
    expect(o.inReviewCents).toBe(999900);
    expect(o.teacherShareCents).toBe(710000);
    expect(o.commissionCents).toBe(o.grossCents - o.teacherShareCents);
    expect(o.netProfitCents).toBe(o.commissionCents - o.expensesCents);
    expect(o.netProfitCents).toBe(190000 - 30000);
    for (const t of o.teachers) expect(t.dueCents).toBe(t.earnedCents - t.paidCents);
    expect(o.dueToTeachersCents).toBe(o.teachers.reduce((n, t) => n + t.dueCents, 0));
    expect(o.teachers.find((t) => t.teacherId === 't1')).toMatchObject({ earnedCents: 560000, paidCents: 350000, dueCents: 210000 });
    expect(o.teachers.find((t) => t.teacherId === 't2')).toMatchObject({ dueCents: 0, sharePercent: 75 });
  });

  it('a date range limits income and payouts, but dues stay all-time', async () => {
    const o = await service().overview({ from: '2026-12-01', to: '2026-12-31' });
    expect(o.grossCents).toBe(600000);
    const nimal = o.teachers.find((t) => t.teacherId === 't1')!;
    expect(nimal.earnedCents).toBe(320000);
    expect(nimal.dueCents).toBe(210000);
  });

  it('a teacher only gets their own figures', async () => {
    const e = await service().teacherEarnings('t2', {});
    expect(e.collectedCents).toBe(200000);
    expect(e.earnedCents).toBe(150000);
    expect(e.balanceCents).toBe(0);
    expect(e.byCourse.map((c) => c.courseId)).toEqual(['c2']);
  });
});

describe('teacher share', () => {
  it('uses the subject override, then the teacher’s share, then 80%', () => {
    expect(effectiveShare(null, null)).toBe(80);
    expect(effectiveShare(70, null)).toBe(70);
    expect(effectiveShare(70, 90)).toBe(90);
    expect(effectiveShare(70, 0)).toBe(0);
  });

  it('rounds the teacher’s cut to the nearest cent', () => {
    expect(teacherCut(333333, 80)).toBe(266666);
    expect(teacherCut(100, 75)).toBe(75);
  });

  it('fixes the share on the payment from the subject at approval', async () => {
    const db = {
      course: {
        findUniqueOrThrow: async () => ({ teacherId: 't1', teacherSharePercent: null, teacher: { sharePercent: 70 } }),
      },
    };
    expect(await shareSnapshot(db as never, 'c1', 350000)).toEqual({
      teacherId: 't1',
      teacherSharePercent: 70,
      teacherShareCents: 245000,
    });
  });
});

describe('report dates (Sri Lanka time)', () => {
  it('counts a payment at 1 am in Colombo on that Colombo day', () => {
    const d = new Date('2026-11-30T20:00:00Z'); // 01:30 on Dec 1 in Colombo
    expect(dayKey(d)).toBe('2026-12-01');
    expect(monthKey(d)).toBe('2026-12');
  });

  it('builds an inclusive day range', () => {
    const r = rangeFilter({ from: '2026-12-01', to: '2026-12-31' })!;
    expect(r.gte!.toISOString()).toBe('2026-11-30T18:30:00.000Z');
    expect(r.lt!.toISOString()).toBe('2026-12-31T18:30:00.000Z');
    expect(rangeFilter({})).toBeUndefined();
  });

  it('charts the last 6 months, or the range’s months', () => {
    expect(chartMonths({}, new Date('2026-12-11T00:00:00Z'))).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(chartMonths({ from: '2026-10-15', to: '2026-12-01' })).toEqual(['2026-10', '2026-11', '2026-12']);
  });
});
