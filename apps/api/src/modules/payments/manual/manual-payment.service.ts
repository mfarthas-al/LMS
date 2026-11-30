import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import {
  isAdminRole,
  SLIP_MAX_BYTES,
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

/** Real file type from the first bytes; the browser-sent type and file name are ignored. */
function sniff(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { mime: 'image/png', ext: 'png' };
  if (buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  return null;
}

const rowInclude = {
  course: { select: { id: true, title: true } },
  student: { select: { id: true, name: true, email: true } },
  reviewedBy: { select: { id: true, name: true } },
} satisfies Prisma.PaymentInclude;
type Row = Prisma.PaymentGetPayload<{ include: typeof rowInclude }>;

const paymentNotFound = () => new NotFoundException({ code: 'PAYMENT_NOT_FOUND', message: 'Payment not found' });

/**
 * Manual (bank deposit / transfer) payments:
 * 1. Student uploads a slip (JPG/PNG/PDF, ≤5 MB, type checked from content) → PENDING_REVIEW.
 *    One pending slip per course; the same file can't be submitted twice (SHA-256).
 * 2. Admin approves → SUCCESS + enrollment in one transaction, or rejects with a reason.
 * The amount owed always comes from the course price; the slip amount is what the student typed.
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
    if (file.size > SLIP_MAX_BYTES) {
      throw new BadRequestException({ code: 'SLIP_TOO_LARGE', message: 'The slip must be 5 MB or smaller', fieldErrors: { slip: ['The slip must be 5 MB or smaller'] } });
    }
    const type = sniff(file.buffer);
    if (!type) {
      throw new BadRequestException({ code: 'SLIP_TYPE', message: 'Upload a JPG, PNG or PDF', fieldErrors: { slip: ['Upload a JPG, PNG or PDF'] } });
    }

    const course = await this.prisma.course.findFirst({ where: { id: input.courseId, isPublished: true } });
    if (!course) throw new NotFoundException({ code: 'COURSE_NOT_FOUND', message: 'Course not found' });
    if (course.priceCents === 0) {
      throw new BadRequestException({ code: 'COURSE_FREE', message: 'This course is free — just enroll.' });
    }
    this.enrollments.assertCanBuy(await this.enrollments.isEnrolled(actor.id, course.id));
    const pending = await this.prisma.payment.count({
      where: { studentId: actor.id, courseId: course.id, status: 'PENDING_REVIEW' },
    });
    if (pending) {
      throw new ConflictException({ code: 'PAYMENT_PENDING', message: 'Your slip for this course is already waiting for review.' });
    }

    const sha = createHash('sha256').update(file.buffer).digest('hex');
    const key = `slips/${actor.id}/${randomBytes(16).toString('hex')}.${type.ext}`;
    await this.storage.put(key, file.buffer);
    try {
      const payment = await this.prisma.payment.create({
        data: {
          studentId: actor.id,
          courseId: course.id,
          method: 'MANUAL',
          status: 'PENDING_REVIEW',
          amountCents: course.priceCents,
          slipStorageKey: key,
          slipMimeType: type.mime,
          slipSizeBytes: file.size,
          slipSha256: sha,
          slipAmountCents: input.amount,
          slipReference: input.reference,
          paidAt: new Date(`${input.paidAt}T00:00:00`),
        },
        include: rowInclude,
      });
      await this.audit.log({
        action: 'payment.slip_submitted',
        actorId: actor.id,
        targetType: 'Payment',
        targetId: payment.id,
        metadata: { courseId: course.id, amountCents: course.priceCents, slipAmountCents: input.amount },
        ip,
      });
      return toStudent(payment);
    } catch (err) {
      await this.storage.remove(key);
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          code: 'SLIP_ALREADY_USED',
          message: 'This slip has already been submitted.',
          fieldErrors: { slip: ['This slip has already been submitted'] },
        });
      }
      throw err;
    }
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
  async slip(actor: RequestUser, paymentId: string): Promise<StreamableFile> {
    const p = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!p || (p.studentId !== actor.id && !isAdminRole(actor.role))) throw paymentNotFound();
    if (!p.slipStorageKey || !p.slipMimeType) throw new NotFoundException({ code: 'NO_SLIP', message: 'No slip for this payment' });
    return new StreamableFile(this.storage.read(p.slipStorageKey), {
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
      const p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: rowInclude });
      if (!p.courseId) throw new BadRequestException({ code: 'NO_COURSE', message: 'Payment has no course' });
      await this.enrollments.grant(tx, p.studentId, p.courseId, p.id);
      await this.audit.log(
        {
          action: 'payment.approved',
          actorId: actor.id,
          targetType: 'Payment',
          targetId: p.id,
          metadata: { studentId: p.studentId, courseId: p.courseId, amountCents: p.amountCents },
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
  };
}

function toAdmin(p: Row): AdminPaymentRow {
  return { ...toStudent(p), student: p.student, reviewedBy: p.reviewedBy };
}
