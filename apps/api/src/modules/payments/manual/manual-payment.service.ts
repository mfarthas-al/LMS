import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import {
  bundlePriceCents,
  isAdminRole,
  SLIP_DAILY_LIMIT,
  type AdminPaymentListQuery,
  type AdminPaymentRow,
  type Paginated,
  type PaymentStatus,
  type SlipUploadInput,
  type StudentPayment,
} from '@lms/shared';
import { isUniqueViolation } from '../../../common/prisma-errors';
import type { RequestUser } from '../../../common/types/request-user';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { EnrollmentsService } from '../../enrollments/enrollments.service';
import { StorageService } from '../../storage/storage.service';
import { inspectSlip } from './slip-inspector';
import { shareSnapshot } from '../../finance/share';

const rowInclude = {
  course: { select: { id: true, title: true } },
  unit: { select: { id: true, title: true, position: true } },
  student: { select: { id: true, name: true, email: true } },
  reviewedBy: { select: { id: true, name: true } },
} satisfies Prisma.PaymentInclude;
type Row = Prisma.PaymentGetPayload<{ include: typeof rowInclude }>;

const slipAlreadyUsed = () =>
  new ConflictException({
    code: 'SLIP_ALREADY_USED',
    message: 'This slip is already used for a payment that is waiting for review or approved.',
    fieldErrors: { slip: ['This slip is already used for another payment'] },
  });

/** A date the student picked (YYYY-MM-DD) as midnight in Sri Lanka, whatever the server's time zone. */
export function colomboDate(day: string): Date {
  return new Date(`${day}T00:00:00+05:30`);
}

const paymentNotFound = () => new NotFoundException({ code: 'PAYMENT_NOT_FOUND', message: 'Payment not found' });

/**
 * Manual (bank deposit / transfer) payments:
 * 1. Student uploads a slip → PENDING_REVIEW. slip-inspector.ts checks the real type, size, image
 *    dimensions and PDF contents (no scripts / attachments / encryption). Max SLIP_DAILY_LIMIT a day.
 *    One pending slip per unit (or per subject for "buy all"). The same file (SHA-256) can't back two
 *    live payments, but can be sent again after a rejection. The checks and the insert run under
 *    advisory locks, so two uploads at the same moment can't both pass.
 * 2. Admin approves → SUCCESS + enrollment in one transaction, or rejects with a reason.
 * A slip pays for one unit (unitId) or for every unit the student doesn't have yet ("buy all", with
 * the course discount). The amount owed is always worked out here; the slip amount is what the student typed.
 */
@Injectable()
export class ManualPaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly enrollments: EnrollmentsService,
    private readonly audit: AuditService,
  ) {}

  async submit(actor: RequestUser, input: SlipUploadInput, file: Express.Multer.File | undefined, ip?: string) {
    if (!file?.buffer?.length) {
      throw new BadRequestException({ code: 'SLIP_REQUIRED', message: 'Attach a photo or PDF of your slip', fieldErrors: { slip: ['Attach a photo or PDF of your slip'] } });
    }
    const type = inspectSlip(file.buffer);
    if (!type.ok) {
      throw new BadRequestException({ code: type.code, message: type.message, fieldErrors: { slip: [type.message] } });
    }
    const today = await this.prisma.payment.count({
      where: { studentId: actor.id, method: 'MANUAL', createdAt: { gt: new Date(Date.now() - 86_400_000) } },
    });
    if (today >= SLIP_DAILY_LIMIT) {
      throw new HttpException(
        { code: 'SLIP_DAILY_LIMIT', message: 'You’ve uploaded too many slips today. Please try again tomorrow.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Cheap checks first, so a doomed upload never reaches storage.
    await this.priceFor(actor, input);
    const sha = createHash('sha256').update(file.buffer).digest('hex');
    const key = `slips/${actor.id}/${randomBytes(16).toString('hex')}.${type.ext}`;
    await this.storage.put(key, file.buffer);
    try {
      const payment = await this.prisma.$transaction(async (tx) => {
        // Same order every time (student+subject, then file), so two uploads can't deadlock.
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`slip:${actor.id}:${input.courseId}`}))`;
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`slip-file:${sha}`}))`;
        const { course, unit, amountCents } = await this.priceFor(actor, input, tx);
        const reused = await tx.payment.findFirst({
          where: { slipSha256: sha, status: { in: ['PENDING_REVIEW', 'SUCCESS'] } },
          select: { id: true },
        });
        if (reused) throw slipAlreadyUsed();
        return tx.payment.create({
        data: {
          studentId: actor.id,
          courseId: course.id,
          unitId: unit?.id ?? null,
          method: 'MANUAL',
          status: 'PENDING_REVIEW',
          amountCents,
          slipStorageKey: key,
          slipMimeType: type.mime,
          slipSizeBytes: file.size,
          slipSha256: sha,
          slipAmountCents: input.amount,
          slipReference: input.reference,
          paidAt: colomboDate(input.paidAt),
        },
        include: rowInclude,
        });
      });
      await this.audit.log({
        action: 'payment.slip_submitted',
        actorId: actor.id,
        targetType: 'Payment',
        targetId: payment.id,
        metadata: { courseId: payment.courseId, unitId: payment.unitId, amountCents: payment.amountCents, slipAmountCents: input.amount },
        ip,
      });
      return toStudent(payment);
    } catch (err) {
      await this.storage.remove(key);
      if (isUniqueViolation(err)) throw slipAlreadyUsed();
      throw err;
    }
  }

  /** What this slip is for and what it costs, after checking the student can buy it now. */
  private async priceFor(actor: RequestUser, input: SlipUploadInput, db: Prisma.TransactionClient = this.prisma) {
    const course = await db.course.findFirst({
      where: { id: input.courseId, isPublished: true },
      include: { units: { select: { id: true, title: true, priceCents: true } } },
    });
    if (!course) throw new NotFoundException({ code: 'COURSE_NOT_FOUND', message: 'Subject not found' });
    this.enrollments.assertCanBuy(await this.enrollments.isEnrolled(actor.id, course.id));
    const bought = await this.enrollments.ownedUnitIds(actor.id, course.id);
    const pending = await db.payment.findMany({
      where: { studentId: actor.id, courseId: course.id, status: 'PENDING_REVIEW' },
      select: { unitId: true },
    });

    if (input.unitId) {
      const unit = course.units.find((u) => u.id === input.unitId);
      if (!unit) throw new NotFoundException({ code: 'UNIT_NOT_FOUND', message: 'Unit not found' });
      if (unit.priceCents === 0) throw new BadRequestException({ code: 'UNIT_FREE', message: 'This unit is free — just open it.' });
      if (bought.has(unit.id)) throw new ConflictException({ code: 'ALREADY_ENROLLED', message: 'You already have this unit.' });
      if (pending.some((p) => p.unitId === unit.id || p.unitId === null)) {
        throw new ConflictException({ code: 'PAYMENT_PENDING', message: 'Your slip for this unit is already waiting for review.' });
      }
      return { course, unit, amountCents: unit.priceCents };
    }

    const remaining = course.units.filter((u) => u.priceCents > 0 && !bought.has(u.id));
    if (course.units.length > 0 && remaining.length === 0 && course.units.some((u) => u.priceCents > 0)) {
      throw new ConflictException({ code: 'ALREADY_ENROLLED', message: 'You already have every unit of this subject.' });
    }
    const amountCents = bundlePriceCents(remaining.map((u) => u.priceCents), course.discountPercent);
    if (amountCents === 0) {
      throw new BadRequestException({ code: 'COURSE_FREE', message: 'This subject is free — just enroll.' });
    }
    if (pending.length) {
      throw new ConflictException({ code: 'PAYMENT_PENDING', message: 'A slip for this subject is already waiting for review.' });
    }
    return { course, unit: null, amountCents };
  }

  async mine(actor: RequestUser): Promise<StudentPayment[]> {
    const rows = await this.prisma.payment.findMany({
      where: { studentId: actor.id },
      include: rowInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(toStudent);
  }

  /** The slip file, for its student or an admin. */
  async slip(actor: RequestUser, paymentId: string, res: Response): Promise<StreamableFile> {
    const p = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!p || (p.studentId !== actor.id && !isAdminRole(actor.role))) throw paymentNotFound();
    if (!p.slipStorageKey || !p.slipMimeType) throw new NotFoundException({ code: 'NO_SLIP', message: 'No slip for this payment' });
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'");
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(await this.storage.read(p.slipStorageKey), {
      type: p.slipMimeType,
      disposition: `inline; filename="slip-${p.id}.${p.slipMimeType === 'application/pdf' ? 'pdf' : p.slipMimeType.split('/')[1]}"`,
    });
  }

  // ---------- admin ----------

  async list(query: AdminPaymentListQuery): Promise<Paginated<AdminPaymentRow>> {
    const where: Prisma.PaymentWhereInput = {
      method: 'MANUAL',
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { student: { name: { contains: query.search, mode: 'insensitive' } } },
              { student: { email: { contains: query.search, mode: 'insensitive' } } },
              { course: { title: { contains: query.search, mode: 'insensitive' } } },
              { unit: { title: { contains: query.search, mode: 'insensitive' } } },
              { slipReference: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({
        where,
        include: rowInclude,
        // Oldest first while reviewing a queue; newest first otherwise.
        orderBy: { createdAt: query.status === 'PENDING_REVIEW' ? 'asc' : 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map(toAdmin), total, page: query.page, pageSize: query.pageSize };
  }

  async approve(actor: RequestUser, paymentId: string, ip?: string): Promise<AdminPaymentRow> {
    const row = await this.prisma.$transaction(async (tx) => {
      // Conditional update: two admins clicking at once can't both approve.
      const { count } = await tx.payment.updateMany({
        where: { id: paymentId, status: 'PENDING_REVIEW' },
        data: { status: 'SUCCESS', reviewedById: actor.id, reviewedAt: new Date(), rejectReason: null },
      });
      if (count === 0) throw await this.notReviewable(tx, paymentId);
      const approved = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, select: { courseId: true, amountCents: true } });
      if (approved.courseId) {
        // Fix the teacher's share now, so later share changes never rewrite this payment.
        await tx.payment.update({ where: { id: paymentId }, data: await shareSnapshot(tx, approved.courseId, approved.amountCents) });
      }
      const p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: rowInclude });
      if (p.unitId) {
        await this.enrollments.grantUnit(tx, p.studentId, p.unitId, p.id);
      } else {
        if (!p.courseId) throw new BadRequestException({ code: 'NO_COURSE', message: 'Payment has no subject' });
        await this.enrollments.grant(tx, p.studentId, p.courseId, p.id);
      }
      await this.audit.log(
        {
          action: 'payment.approved',
          actorId: actor.id,
          targetType: 'Payment',
          targetId: p.id,
          metadata: { studentId: p.studentId, courseId: p.courseId, unitId: p.unitId, amountCents: p.amountCents },
          ip,
        },
        tx,
      );
      return p;
    });
    return toAdmin(row);
  }

  async reject(actor: RequestUser, paymentId: string, reason: string, ip?: string): Promise<AdminPaymentRow> {
    const row = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.payment.updateMany({
        where: { id: paymentId, status: 'PENDING_REVIEW' },
        data: { status: 'REJECTED', reviewedById: actor.id, reviewedAt: new Date(), rejectReason: reason },
      });
      if (count === 0) throw await this.notReviewable(tx, paymentId);
      const p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: rowInclude });
      await this.audit.log(
        { action: 'payment.rejected', actorId: actor.id, targetType: 'Payment', targetId: p.id, metadata: { reason }, ip },
        tx,
      );
      return p;
    });
    return toAdmin(row);
  }

  private async notReviewable(tx: Prisma.TransactionClient, paymentId: string) {
    const p = await tx.payment.findUnique({ where: { id: paymentId }, select: { status: true } });
    if (!p) return paymentNotFound();
    return new ConflictException({
      code: 'PAYMENT_ALREADY_REVIEWED',
      message: `This payment was already ${p.status === 'SUCCESS' ? 'approved' : p.status.toLowerCase().replace('_', ' ')}.`,
    });
  }
}

function toStudent(p: Row): StudentPayment {
  return {
    id: p.id,
    status: p.status as PaymentStatus,
    amountCents: p.amountCents,
    slipAmountCents: p.slipAmountCents,
    slipReference: p.slipReference,
    slipMimeType: p.slipMimeType,
    paidAt: p.paidAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    reviewedAt: p.reviewedAt?.toISOString() ?? null,
    rejectReason: p.rejectReason,
    course: p.course ?? { id: '', title: '(deleted course)' },
    unit: p.unit ? { id: p.unit.id, title: p.unit.title, number: p.unit.position } : null,
  };
}

function toAdmin(p: Row): AdminPaymentRow {
  return { ...toStudent(p), student: p.student, reviewedBy: p.reviewedBy };
}
