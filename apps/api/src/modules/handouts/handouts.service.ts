import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { isAdminRole, type HandoutListQuery, type HandoutRequestRow, type HandoutStatus, type Paginated, type ViewerUnitState } from '@lms/shared';
import { activeEnrollment } from '../../common/course-access';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { formatAddress } from '../users/users.service';

const rowInclude = {
  student: { select: { id: true, name: true, phone: true, email: true } },
  unit: { select: { id: true, title: true, position: true, course: { select: { id: true, title: true, teacherId: true } } } },
  postedBy: { select: { id: true, name: true } },
} satisfies Prisma.HandoutRequestInclude;

type Row = Prisma.HandoutRequestGetPayload<{ include: typeof rowInclude }>;

/**
 * Printed handouts posted to students.
 * - A teacher ticks "Printed handout" on a unit. A student who owns the unit (bought it, the whole
 *   subject, or it's free) asks for it; their profile address is copied onto the request, and they
 *   must add an address first.
 * - Admins see every request; teachers see requests for their own subjects. Either marks it posted.
 */
@Injectable()
export class HandoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async request(student: RequestUser, unitId: string, ip?: string): Promise<NonNullable<ViewerUnitState['handout']>> {
    const unit = await this.prisma.unit.findFirst({
      where: { id: unitId, course: { isPublished: true } },
      select: { id: true, title: true, hasHandout: true, priceCents: true, courseId: true, course: { select: { title: true, teacherId: true } } },
    });
    if (!unit) throw new NotFoundException({ code: 'UNIT_NOT_FOUND', message: 'Unit not found' });
    if (!unit.hasHandout) {
      throw new BadRequestException({ code: 'NO_HANDOUT', message: 'This unit has no printed handout.' });
    }
    if (!(await this.owns(student.id, unit))) {
      throw new BadRequestException({ code: 'NOT_ENROLLED', message: 'Buy this unit first to get its handout.' });
    }
    const existing = await this.prisma.handoutRequest.findUnique({ where: { studentId_unitId: { studentId: student.id, unitId } } });
    if (existing) return toState(existing);

    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: student.id } });
    const address = formatAddress(me);
    if (!address) {
      throw new BadRequestException({
        code: 'ADDRESS_REQUIRED',
        message: 'Add your postal address in your profile so we can post the handout.',
      });
    }
    const created = await this.prisma.handoutRequest.create({ data: { studentId: student.id, unitId, address } });
    await this.audit.log({
      action: 'handout.requested',
      actorId: student.id,
      targetType: 'Unit',
      targetId: unitId,
      metadata: { courseId: unit.courseId, courseTitle: unit.course.title, unitTitle: unit.title, teacherId: unit.course.teacherId },
      ip,
    });
    return toState(created);
  }

  /** A student can take back a request that hasn't been posted yet. */
  async cancel(student: RequestUser, unitId: string, ip?: string): Promise<void> {
    const existing = await this.prisma.handoutRequest.findUnique({ where: { studentId_unitId: { studentId: student.id, unitId } } });
    if (!existing) return;
    if (existing.status === 'POSTED') {
      throw new ConflictException({ code: 'ALREADY_POSTED', message: 'This handout has already been posted.' });
    }
    await this.prisma.handoutRequest.delete({ where: { id: existing.id } });
    await this.audit.log({ action: 'handout.cancelled', actorId: student.id, targetType: 'Unit', targetId: unitId, ip });
  }

  async list(actor: RequestUser, query: HandoutListQuery): Promise<Paginated<HandoutRequestRow>> {
    const where: Prisma.HandoutRequestWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(isAdminRole(actor.role) ? {} : { unit: { course: { teacherId: actor.id } } }),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.handoutRequest.count({ where }),
      this.prisma.handoutRequest.findMany({
        where,
        include: rowInclude,
        // Oldest waiting first, so nobody is forgotten; posted ones newest first.
        orderBy: query.status === 'POSTED' ? { postedAt: 'desc' } : [{ status: 'asc' }, { requestedAt: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map(toRow), total, page: query.page, pageSize: query.pageSize };
  }

  async markPosted(actor: RequestUser, id: string, ip?: string): Promise<HandoutRequestRow> {
    const row = await this.prisma.handoutRequest.findUnique({ where: { id }, include: rowInclude });
    if (!row || (!isAdminRole(actor.role) && row.unit.course.teacherId !== actor.id)) {
      throw new NotFoundException({ code: 'HANDOUT_NOT_FOUND', message: 'Request not found' });
    }
    if (row.status === 'POSTED') return toRow(row);
    const updated = await this.prisma.handoutRequest.update({
      where: { id },
      data: { status: 'POSTED', postedAt: new Date(), postedById: actor.id },
      include: rowInclude,
    });
    await this.audit.log({
      action: 'handout.posted',
      actorId: actor.id,
      targetType: 'User',
      targetId: row.student.id,
      metadata: {
        studentName: row.student.name,
        courseId: row.unit.course.id,
        courseTitle: row.unit.course.title,
        unitTitle: row.unit.title,
        teacherId: row.unit.course.teacherId,
      },
      ip,
    });
    return toRow(updated);
  }

  private async owns(studentId: string, unit: { id: string; priceCents: number; courseId: string }) {
    if (unit.priceCents === 0) return true;
    const n = await this.prisma.enrollment.count({
      where: { studentId, ...activeEnrollment(), OR: [{ courseId: unit.courseId }, { unitId: unit.id }] },
    });
    return n > 0;
  }
}

function toState(h: { status: string; requestedAt: Date; postedAt: Date | null }) {
  return { status: h.status as HandoutStatus, requestedAt: h.requestedAt.toISOString(), postedAt: h.postedAt?.toISOString() ?? null };
}

function toRow(r: Row): HandoutRequestRow {
  return {
    id: r.id,
    status: r.status as HandoutStatus,
    requestedAt: r.requestedAt.toISOString(),
    postedAt: r.postedAt?.toISOString() ?? null,
    address: r.address,
    student: r.student,
    unit: { id: r.unit.id, title: r.unit.title, number: r.unit.position },
    course: { id: r.unit.course.id, title: r.unit.course.title },
    postedBy: r.postedBy,
  };
}
