import { BadRequestException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { randomBytes } from 'node:crypto';
import {
  DEFAULT_TEACHER_SHARE,
  effectiveShare,
  PAYOUT_METHOD_LABEL,
  type ExpenseCategory,
  type ExpenseInput,
  type ExpenseList,
  type ExpenseListQuery,
  type ExpenseRow,
  type FinanceOverview,
  type FinanceRange,
  type FinanceTeacherRow,
  type PaymentStatus,
  type PayoutCreateInput,
  type PayoutAdjustmentInput,
  type PayoutKind,
  type PayoutListQuery,
  type PayoutRow,
  type Paginated,
  type ReportRange,
  type TeacherEarnings,
  type TeacherPaymentList,
  type TeacherPaymentsQuery,
  type TeacherStatement,
} from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { inspectSlip } from '../payments/manual/slip-inspector';
import { StorageService } from '../storage/storage.service';
import { chartMonths, dayKey, dayStart, monthKey, monthStart, rangeFilter, shiftMonth } from './dates';

/** Roles that can teach a subject (and so earn and be paid). */
const TEACHING_ROLES = ['TEACHER', 'ADMIN', 'SUPER_ADMIN'] as const;

const notFound = (what: string) => new NotFoundException({ code: 'NOT_FOUND', message: `${what} not found` });

const payoutInclude = {
  teacher: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.TeacherPayoutInclude;

const expenseInclude = { createdBy: { select: { id: true, name: true } } } satisfies Prisma.ExpenseInclude;

/**
 * All money figures come from two sources so every screen agrees:
 * - approved payments, each carrying the teacher's share fixed at approval;
 * - payouts (append-only) and expenses.
 * Teachers only ever get their own figures; everything else is for the super admin.
 */
@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  // ---------- teacher ----------

  async teacherEarnings(teacherId: string, range: FinanceRange): Promise<TeacherEarnings> {
    const when = rangeFilter(range);
    const months = chartMonths(range);
    const [teacher, inRange, forChart, courses, allEarned, allPaid, paidInRange, inReview] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: teacherId }, select: { sharePercent: true } }),
      this.prisma.payment.findMany({
        where: { status: 'SUCCESS', teacherId, ...(when ? { reviewedAt: when } : {}) },
        select: { amountCents: true, teacherShareCents: true, courseId: true, studentId: true },
      }),
      this.prisma.payment.findMany({
        where: { status: 'SUCCESS', teacherId, reviewedAt: { gte: monthStart(months[0]!), lt: monthStart(shiftMonth(months.at(-1)!, 1)) } },
        select: { amountCents: true, teacherShareCents: true, reviewedAt: true },
      }),
      this.prisma.course.findMany({
        where: { teacherId },
        select: { id: true, title: true, teacherSharePercent: true },
        orderBy: { title: 'asc' },
      }),
      this.prisma.payment.aggregate({ where: { status: 'SUCCESS', teacherId }, _sum: { teacherShareCents: true } }),
      this.prisma.teacherPayout.aggregate({ where: { teacherId }, _sum: { amountCents: true } }),
      this.prisma.teacherPayout.aggregate({ where: { teacherId, ...(when ? { paidOn: when } : {}) }, _sum: { amountCents: true } }),
      this.prisma.payment.aggregate({
        where: { status: 'PENDING_REVIEW', course: { teacherId } },
        _sum: { amountCents: true },
      }),
    ]);

    // Subjects that earned in the range, plus the teacher's current subjects (even at zero).
    const titles = new Map(courses.map((c) => [c.id, c]));
    const missing = [...new Set(inRange.map((p) => p.courseId).filter((id): id is string => !!id && !titles.has(id)))];
    if (missing.length) {
      const old = await this.prisma.course.findMany({
        where: { id: { in: missing } },
        select: { id: true, title: true, teacherSharePercent: true },
      });
      for (const c of old) titles.set(c.id, c);
    }
    const byCourse = [...titles.values()].map((c) => {
      const rows = inRange.filter((p) => p.courseId === c.id);
      return {
        courseId: c.id,
        title: c.title,
        sharePercent: effectiveShare(teacher.sharePercent, c.teacherSharePercent),
        students: new Set(rows.map((r) => r.studentId)).size,
        collectedCents: sum(rows.map((r) => r.amountCents)),
        earnedCents: sum(rows.map((r) => r.teacherShareCents ?? 0)),
      };
    });
    byCourse.sort((a, b) => b.collectedCents - a.collectedCents || a.title.localeCompare(b.title));

    return {
      range: toRange(range),
      sharePercent: teacher.sharePercent ?? DEFAULT_TEACHER_SHARE,
      collectedCents: sum(inRange.map((p) => p.amountCents)),
      earnedCents: sum(inRange.map((p) => p.teacherShareCents ?? 0)),
      paidCents: paidInRange._sum.amountCents ?? 0,
      balanceCents: (allEarned._sum.teacherShareCents ?? 0) - (allPaid._sum.amountCents ?? 0),
      inReviewCents: inReview._sum.amountCents ?? 0,
      monthly: months.map((m) => {
        const rows = forChart.filter((p) => p.reviewedAt && monthKey(p.reviewedAt) === m);
        return { month: m, grossCents: sum(rows.map((r) => r.amountCents)), earnedCents: sum(rows.map((r) => r.teacherShareCents ?? 0)) };
      }),
      byCourse,
    };
  }

  /**
   * Payments on a teacher's subjects. Approved ones belong to the teacher fixed at approval; slips
   * still waiting (or rejected) belong to the subject's current teacher.
   */
  async teacherPayments(teacherId: string, query: TeacherPaymentsQuery): Promise<TeacherPaymentList> {
    const when = rangeFilter(query);
    const base: Prisma.PaymentWhereInput = {
      AND: [
        { OR: [{ teacherId }, { teacherId: null, course: { teacherId } }] },
        { status: { in: ['SUCCESS', 'PENDING_REVIEW', 'REJECTED', 'REFUNDED'] } },
        ...(query.courseId ? [{ courseId: query.courseId }] : []),
        ...(when ? [{ createdAt: when }] : []),
        ...(query.search
          ? [
              {
                OR: [
                  { student: { name: { contains: query.search, mode: 'insensitive' as const } } },
                  { slipReference: { contains: query.search, mode: 'insensitive' as const } },
                ],
              },
            ]
          : []),
      ],
    };
    const statusFilter: Record<TeacherPaymentsQuery['status'], Prisma.PaymentWhereInput> = {
      all: {},
      approved: { status: 'SUCCESS' },
      in_review: { status: 'PENDING_REVIEW' },
      rejected: { status: 'REJECTED' },
    };
    const where: Prisma.PaymentWhereInput = { AND: [base, statusFilter[query.status]] };

    const [total, rows, approved, inReview, rejectedCount] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          student: { select: { id: true, name: true } },
          course: { select: { id: true, title: true } },
          unit: { select: { title: true, position: true } },
        },
      }),
      this.prisma.payment.aggregate({ where: { AND: [base, { status: 'SUCCESS' }] }, _sum: { amountCents: true, teacherShareCents: true } }),
      this.prisma.payment.aggregate({ where: { AND: [base, { status: 'PENDING_REVIEW' }] }, _sum: { amountCents: true } }),
      this.prisma.payment.count({ where: { AND: [base, { status: 'REJECTED' }] } }),
    ]);

    return {
      items: rows.map((p) => ({
        id: p.id,
        student: p.student,
        course: p.course ?? { id: '', title: '(deleted subject)' },
        unit: p.unit ? { title: p.unit.title, number: p.unit.position } : null,
        amountCents: p.amountCents,
        status: p.status as PaymentStatus,
        sharePercent: p.teacherSharePercent,
        shareCents: p.teacherShareCents,
        reference: p.slipReference,
        submittedAt: p.createdAt.toISOString(),
        approvedAt: p.status === 'SUCCESS' ? (p.reviewedAt?.toISOString() ?? null) : null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
      summary: {
        approvedCents: approved._sum.amountCents ?? 0,
        earnedCents: approved._sum.teacherShareCents ?? 0,
        inReviewCents: inReview._sum.amountCents ?? 0,
        rejectedCount,
      },
    };
  }

  /** Earnings and payouts in a range, with the balance before and after. */
  async statement(teacherId: string, range: FinanceRange): Promise<TeacherStatement> {
    const teacher = await this.prisma.user.findUnique({
      where: { id: teacherId },
      select: { id: true, name: true, email: true, sharePercent: true },
    });
    if (!teacher) throw notFound('Teacher');
    const when = rangeFilter(range);
    const before = range.from ? { lt: dayStart(range.from) } : null;

    const [payments, payouts, earnedBefore, paidBefore] = await Promise.all([
      this.prisma.payment.findMany({
        where: { status: 'SUCCESS', teacherId, ...(when ? { reviewedAt: when } : {}) },
        select: {
          id: true,
          reviewedAt: true,
          createdAt: true,
          teacherShareCents: true,
          student: { select: { name: true } },
          course: { select: { title: true } },
          unit: { select: { position: true } },
        },
      }),
      this.prisma.teacherPayout.findMany({ where: { teacherId, ...(when ? { paidOn: when } : {}) } }),
      before
        ? this.prisma.payment.aggregate({ where: { status: 'SUCCESS', teacherId, reviewedAt: before }, _sum: { teacherShareCents: true } })
        : null,
      before ? this.prisma.teacherPayout.aggregate({ where: { teacherId, paidOn: before }, _sum: { amountCents: true } }) : null,
    ]);

    const opening = (earnedBefore?._sum.teacherShareCents ?? 0) - (paidBefore?._sum.amountCents ?? 0);
    const entries = [
      ...payments.map((p) => ({
        at: p.reviewedAt ?? p.createdAt,
        kind: 'earning' as const,
        description: [p.student.name, p.course?.title ?? '(deleted subject)', p.unit ? `Unit ${p.unit.position}` : 'All units'].join(' · '),
        amountCents: p.teacherShareCents ?? 0,
      })),
      ...payouts.map((p) => ({
        at: p.paidOn,
        kind: 'payout' as const,
        description: [PAYOUT_METHOD_LABEL[p.method as PayoutKind] ?? p.method, p.reference, p.note].filter(Boolean).join(' · '),
        amountCents: -p.amountCents,
      })),
    ].sort((a, b) => a.at.getTime() - b.at.getTime());

    let balance = opening;
    const lines = entries.map((e) => {
      balance += e.amountCents;
      return { date: dayKey(e.at), kind: e.kind, description: e.description, amountCents: e.amountCents, balanceCents: balance };
    });
    const earned = sum(payments.map((p) => p.teacherShareCents ?? 0));
    const paid = sum(payouts.map((p) => p.amountCents));
    return {
      teacher: { id: teacher.id, name: teacher.name, email: teacher.email },
      range: toRange(range),
      sharePercent: teacher.sharePercent ?? DEFAULT_TEACHER_SHARE,
      openingCents: opening,
      earnedCents: earned,
      paidCents: paid,
      closingCents: opening + earned - paid,
      lines,
    };
  }

  // ---------- super admin ----------

  async overview(range: FinanceRange): Promise<FinanceOverview> {
    const when = rangeFilter(range);
    const months = chartMonths(range);
    const chartWhen = { gte: monthStart(months[0]!), lt: monthStart(shiftMonth(months.at(-1)!, 1)) };

    const [payments, chartPayments, expenses, chartExpenses, payoutsInRange, earnedAll, paidAll, inReview, teachers, courses] =
      await Promise.all([
        this.prisma.payment.findMany({
          where: { status: 'SUCCESS', ...(when ? { reviewedAt: when } : {}) },
          select: { amountCents: true, teacherShareCents: true, teacherId: true, courseId: true, studentId: true },
        }),
        this.prisma.payment.findMany({
          where: { status: 'SUCCESS', reviewedAt: chartWhen },
          select: { amountCents: true, teacherShareCents: true, reviewedAt: true },
        }),
        this.prisma.expense.aggregate({ where: { deletedAt: null, ...(when ? { spentOn: when } : {}) }, _sum: { amountCents: true } }),
        this.prisma.expense.findMany({ where: { deletedAt: null, spentOn: chartWhen }, select: { amountCents: true, spentOn: true } }),
        this.prisma.teacherPayout.groupBy({ by: ['teacherId'], where: when ? { paidOn: when } : {}, _sum: { amountCents: true } }),
        this.prisma.payment.groupBy({ by: ['teacherId'], where: { status: 'SUCCESS', teacherId: { not: null } }, _sum: { teacherShareCents: true } }),
        this.prisma.teacherPayout.groupBy({ by: ['teacherId'], _sum: { amountCents: true } }),
        this.prisma.payment.aggregate({ where: { status: 'PENDING_REVIEW' }, _sum: { amountCents: true } }),
        this.prisma.user.findMany({
          where: { OR: [{ role: 'TEACHER' }, { coursesTaught: { some: {} } }, { earnedPayments: { some: {} } }, { payoutsReceived: { some: {} } }] },
          select: { id: true, name: true, sharePercent: true, _count: { select: { coursesTaught: true } } },
          orderBy: { name: 'asc' },
        }),
        this.prisma.course.findMany({
          select: { id: true, title: true, teacherSharePercent: true, teacherId: true, teacher: { select: { name: true, sharePercent: true } } },
        }),
      ]);

    const gross = sum(payments.map((p) => p.amountCents));
    const teacherShare = sum(payments.map((p) => p.teacherShareCents ?? 0));
    const expensesCents = expenses._sum.amountCents ?? 0;
    const paidInRange = new Map(payoutsInRange.map((r) => [r.teacherId, r._sum.amountCents ?? 0]));
    const earnedEver = new Map(earnedAll.map((r) => [r.teacherId!, r._sum.teacherShareCents ?? 0]));
    const paidEver = new Map(paidAll.map((r) => [r.teacherId, r._sum.amountCents ?? 0]));

    const teacherRows: FinanceTeacherRow[] = teachers.map((t) => {
      const rows = payments.filter((p) => p.teacherId === t.id);
      return {
        teacherId: t.id,
        name: t.name,
        sharePercent: t.sharePercent ?? DEFAULT_TEACHER_SHARE,
        customShare: t.sharePercent,
        courses: t._count.coursesTaught,
        students: new Set(rows.map((r) => r.studentId)).size,
        grossCents: sum(rows.map((r) => r.amountCents)),
        earnedCents: sum(rows.map((r) => r.teacherShareCents ?? 0)),
        paidCents: paidInRange.get(t.id) ?? 0,
        dueCents: (earnedEver.get(t.id) ?? 0) - (paidEver.get(t.id) ?? 0),
      };
    });
    teacherRows.sort((a, b) => b.grossCents - a.grossCents || a.name.localeCompare(b.name));

    const courseRows = courses
      .map((c) => {
        const rows = payments.filter((p) => p.courseId === c.id);
        const grossC = sum(rows.map((r) => r.amountCents));
        const teacherC = sum(rows.map((r) => r.teacherShareCents ?? 0));
        return {
          courseId: c.id,
          title: c.title,
          teacherId: c.teacherId,
          teacherName: c.teacher.name,
          teacherSharePercent: c.teacher.sharePercent ?? DEFAULT_TEACHER_SHARE,
          sharePercent: effectiveShare(c.teacher.sharePercent, c.teacherSharePercent),
          customShare: c.teacherSharePercent,
          students: new Set(rows.map((r) => r.studentId)).size,
          grossCents: grossC,
          teacherCents: teacherC,
          platformCents: grossC - teacherC,
        };
      })
      .sort((a, b) => b.grossCents - a.grossCents || a.title.localeCompare(b.title));

    return {
      range: toRange(range),
      grossCents: gross,
      teacherShareCents: teacherShare,
      commissionCents: gross - teacherShare,
      expensesCents,
      netProfitCents: gross - teacherShare - expensesCents,
      paidToTeachersCents: sum([...paidInRange.values()]),
      dueToTeachersCents: sum([...earnedEver.values()]) - sum([...paidEver.values()]),
      inReviewCents: inReview._sum.amountCents ?? 0,
      monthly: months.map((m) => {
        const rows = chartPayments.filter((p) => p.reviewedAt && monthKey(p.reviewedAt) === m);
        const g = sum(rows.map((r) => r.amountCents));
        const e = sum(rows.map((r) => r.teacherShareCents ?? 0));
        const x = sum(chartExpenses.filter((r) => monthKey(r.spentOn) === m).map((r) => r.amountCents));
        return { month: m, grossCents: g, earnedCents: e, commissionCents: g - e, expensesCents: x };
      }),
      teachers: teacherRows,
      courses: courseRows,
    };
  }

  async setTeacherShare(actor: RequestUser, teacherId: string, sharePercent: number | null, ip?: string) {
    const user = await this.prisma.user.findUnique({ where: { id: teacherId }, select: { id: true, name: true, role: true, sharePercent: true } });
    if (!user || !(TEACHING_ROLES as readonly string[]).includes(user.role)) throw notFound('Teacher');
    await this.prisma.user.update({ where: { id: teacherId }, data: { sharePercent } });
    await this.audit.log({
      action: 'finance.share_changed',
      actorId: actor.id,
      targetType: 'User',
      targetId: teacherId,
      metadata: { teacherName: user.name, from: user.sharePercent, to: sharePercent },
      ip,
    });
  }

  async setCourseShare(actor: RequestUser, courseId: string, sharePercent: number | null, ip?: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, select: { id: true, title: true, teacherSharePercent: true } });
    if (!course) throw notFound('Subject');
    await this.prisma.course.update({ where: { id: courseId }, data: { teacherSharePercent: sharePercent } });
    // Not targeted at the course, so it stays out of the subject's own (teacher-visible) trail.
    await this.audit.log({
      action: 'finance.share_changed',
      actorId: actor.id,
      targetType: 'Share',
      targetId: courseId,
      metadata: { subjectTitle: course.title, from: course.teacherSharePercent, to: sharePercent },
      ip,
    });
  }

  // ---------- payouts ----------

  async payouts(query: PayoutListQuery): Promise<Paginated<PayoutRow>> {
    const where: Prisma.TeacherPayoutWhereInput = query.teacherId ? { teacherId: query.teacherId } : {};
    const [total, rows] = await Promise.all([
      this.prisma.teacherPayout.count({ where }),
      this.prisma.teacherPayout.findMany({
        where,
        include: payoutInclude,
        orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map(toPayout), total, page: query.page, pageSize: query.pageSize };
  }

  async recordPayout(actor: RequestUser, input: PayoutCreateInput, ip?: string): Promise<PayoutRow> {
    const teacher = await this.teacherOrThrow(input.teacherId);
    const row = await this.prisma.teacherPayout.create({
      data: {
        teacherId: teacher.id,
        amountCents: input.amount,
        method: input.method,
        reference: input.reference,
        paidOn: dayStart(input.paidOn),
        note: input.note,
        createdById: actor.id,
      },
      include: payoutInclude,
    });
    await this.audit.log({
      action: 'finance.payout_recorded',
      actorId: actor.id,
      targetType: 'TeacherPayout',
      targetId: row.id,
      metadata: { teacherId: teacher.id, teacherName: teacher.name, amountCents: input.amount, method: input.method },
      ip,
    });
    return toPayout(row);
  }

  /** Payouts are never edited; a mistake gets a new correcting entry (positive or negative). */
  async adjustPayout(actor: RequestUser, input: PayoutAdjustmentInput, ip?: string): Promise<PayoutRow> {
    const teacher = await this.teacherOrThrow(input.teacherId);
    if (input.adjustsId) {
      const original = await this.prisma.teacherPayout.findUnique({ where: { id: input.adjustsId }, select: { teacherId: true } });
      if (!original || original.teacherId !== teacher.id) {
        throw new BadRequestException({ code: 'PAYOUT_MISMATCH', message: 'That payout belongs to another teacher.' });
      }
    }
    const row = await this.prisma.teacherPayout.create({
      data: {
        teacherId: teacher.id,
        amountCents: input.amount,
        method: 'ADJUSTMENT',
        paidOn: dayStart(input.paidOn),
        note: input.note,
        adjustsId: input.adjustsId ?? null,
        createdById: actor.id,
      },
      include: payoutInclude,
    });
    await this.audit.log({
      action: 'finance.payout_adjusted',
      actorId: actor.id,
      targetType: 'TeacherPayout',
      targetId: row.id,
      metadata: { teacherId: teacher.id, teacherName: teacher.name, amountCents: input.amount, adjustsId: input.adjustsId ?? null },
      ip,
    });
    return toPayout(row);
  }

  // ---------- expenses ----------

  async expenses(query: ExpenseListQuery): Promise<ExpenseList> {
    const when = rangeFilter(query);
    const where: Prisma.ExpenseWhereInput = {
      deletedAt: null,
      ...(when ? { spentOn: when } : {}),
      ...(query.category ? { category: query.category } : {}),
    };
    const [total, rows, totalSum, byCategory] = await Promise.all([
      this.prisma.expense.count({ where }),
      this.prisma.expense.findMany({
        where,
        include: expenseInclude,
        orderBy: [{ spentOn: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.expense.aggregate({ where, _sum: { amountCents: true } }),
      this.prisma.expense.groupBy({ by: ['category'], where, _sum: { amountCents: true } }),
    ]);
    return {
      items: rows.map(toExpense),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalCents: totalSum._sum.amountCents ?? 0,
      byCategory: byCategory
        .map((r) => ({ category: r.category as ExpenseCategory, amountCents: r._sum.amountCents ?? 0 }))
        .sort((a, b) => b.amountCents - a.amountCents),
    };
  }

  async addExpense(actor: RequestUser, input: ExpenseInput, file: Express.Multer.File | undefined, ip?: string): Promise<ExpenseRow> {
    const receipt = await this.storeReceipt(actor, file);
    const row = await this.prisma.expense.create({
      data: {
        category: input.category,
        amountCents: input.amount,
        spentOn: dayStart(input.spentOn),
        description: input.description,
        createdById: actor.id,
        ...receipt,
      },
      include: expenseInclude,
    });
    await this.audit.log({
      action: 'finance.expense_added',
      actorId: actor.id,
      targetType: 'Expense',
      targetId: row.id,
      metadata: { category: input.category, amountCents: input.amount },
      ip,
    });
    return toExpense(row);
  }

  async updateExpense(
    actor: RequestUser,
    id: string,
    input: ExpenseInput,
    file: Express.Multer.File | undefined,
    ip?: string,
  ): Promise<ExpenseRow> {
    const existing = await this.prisma.expense.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw notFound('Expense');
    const receipt = await this.storeReceipt(actor, file);
    const row = await this.prisma.expense.update({
      where: { id },
      data: {
        category: input.category,
        amountCents: input.amount,
        spentOn: dayStart(input.spentOn),
        description: input.description,
        ...receipt,
      },
      include: expenseInclude,
    });
    if (receipt && existing.receiptStorageKey) await this.storage.remove(existing.receiptStorageKey).catch(() => undefined);
    await this.audit.log({
      action: 'finance.expense_updated',
      actorId: actor.id,
      targetType: 'Expense',
      targetId: id,
      metadata: {
        category: input.category,
        amountCents: input.amount,
        previous: { category: existing.category, amountCents: existing.amountCents, spentOn: dayKey(existing.spentOn) },
      },
      ip,
    });
    return toExpense(row);
  }

  /** Hidden, not erased: the record and its receipt stay for the books. */
  async deleteExpense(actor: RequestUser, id: string, ip?: string): Promise<void> {
    const { count } = await this.prisma.expense.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count === 0) throw notFound('Expense');
    await this.audit.log({ action: 'finance.expense_deleted', actorId: actor.id, targetType: 'Expense', targetId: id, ip });
  }

  async receipt(id: string, res: Response): Promise<StreamableFile> {
    const e = await this.prisma.expense.findUnique({ where: { id } });
    if (!e?.receiptStorageKey || !e.receiptMimeType) throw notFound('Receipt');
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'");
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const ext = e.receiptMimeType === 'application/pdf' ? 'pdf' : e.receiptMimeType.split('/')[1];
    return new StreamableFile(await this.storage.read(e.receiptStorageKey), {
      type: e.receiptMimeType,
      disposition: `inline; filename="receipt-${e.id}.${ext}"`,
    });
  }

  // ---------- helpers ----------

  /** Receipts get the same checks as payment slips (real file type, size, no active PDF content). */
  private async storeReceipt(actor: RequestUser, file: Express.Multer.File | undefined) {
    if (!file?.buffer?.length) return undefined;
    const type = inspectSlip(file.buffer);
    if (!type.ok) {
      throw new BadRequestException({ code: type.code, message: type.message, fieldErrors: { receipt: [type.message] } });
    }
    const key = `receipts/${actor.id}/${randomBytes(16).toString('hex')}.${type.ext}`;
    await this.storage.put(key, file.buffer);
    return { receiptStorageKey: key, receiptMimeType: type.mime, receiptSizeBytes: file.buffer.length };
  }

  private async teacherOrThrow(teacherId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: teacherId }, select: { id: true, name: true, role: true } });
    if (!user || !(TEACHING_ROLES as readonly string[]).includes(user.role)) {
      throw new BadRequestException({ code: 'NOT_A_TEACHER', message: 'Choose a teacher', fieldErrors: { teacherId: ['Choose a teacher'] } });
    }
    return user;
  }
}

function sum(values: number[]): number {
  return values.reduce((n, v) => n + v, 0);
}

function toRange(range: FinanceRange): ReportRange {
  return { from: range.from ?? null, to: range.to ?? null };
}

function toPayout(p: Prisma.TeacherPayoutGetPayload<{ include: typeof payoutInclude }>): PayoutRow {
  return {
    id: p.id,
    teacher: p.teacher,
    amountCents: p.amountCents,
    method: p.method as PayoutKind,
    reference: p.reference,
    paidOn: dayKey(p.paidOn),
    note: p.note,
    adjustsId: p.adjustsId,
    createdBy: p.createdBy,
    createdAt: p.createdAt.toISOString(),
  };
}

function toExpense(e: Prisma.ExpenseGetPayload<{ include: typeof expenseInclude }>): ExpenseRow {
  return {
    id: e.id,
    category: e.category as ExpenseCategory,
    amountCents: e.amountCents,
    spentOn: dayKey(e.spentOn),
    description: e.description,
    receiptMimeType: e.receiptMimeType,
    createdBy: e.createdBy,
    createdAt: e.createdAt.toISOString(),
  };
}
