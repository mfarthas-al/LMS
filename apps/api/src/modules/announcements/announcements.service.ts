import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  isAdminRole,
  type Announcement,
  type AnnouncementData,
  type AnnouncementKind,
  type AnnouncementListQuery,
  type Level,
  type Paginated,
  type Stream,
} from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';

export const include = { author: { select: { id: true, name: true, role: true } } } satisfies Prisma.AnnouncementInclude;
export type Row = Prisma.AnnouncementGetPayload<{ include: typeof include }>;

const notFound = () => new NotFoundException({ code: 'ANNOUNCEMENT_NOT_FOUND', message: 'Announcement not found' });

/** Seminars stay on students' dashboards until this long after they start. */
export const SEMINAR_GRACE_MS = 2 * 60 * 60 * 1000;

/**
 * Announcements: general news, or a seminar (special class) with a date and time.
 * - Each can be for everyone, or only O/L, A/L, or one A/L stream. Students only see the ones
 *   meant for them; teachers and admins see all.
 * - Admins and teachers post them. The author can edit or delete their own; admins can edit or
 *   delete any. Every change is in the activity trail with the actor's role.
 */
@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(viewer: RequestUser, query: AnnouncementListQuery): Promise<Paginated<Announcement>> {
    const where: Prisma.AnnouncementWhereInput = {
      ...(await this.audienceFor(viewer)),
      ...(query.kind ? { kind: query.kind } : {}),
      ...(query.from ? { eventAt: { gte: new Date(query.from) } } : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.announcement.count({ where }),
      this.prisma.announcement.findMany({
        where,
        include,
        orderBy: query.from ? { eventAt: 'asc' } : { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map((r) => toDto(r, viewer)), total, page: query.page, pageSize: query.pageSize };
  }

  /**
   * Students: only announcements for everyone or for their level (and stream). Others: all.
   * Exported shape so the dashboard feed uses the same rule.
   */
  async audienceFor(viewer: RequestUser): Promise<Prisma.AnnouncementWhereInput> {
    if (viewer.role !== 'STUDENT') return {};
    const me = await this.prisma.user.findUnique({ where: { id: viewer.id }, select: { level: true, stream: true } });
    return audienceWhere(me?.level ?? null, me?.stream ?? null);
  }

  async create(actor: RequestUser, input: AnnouncementData, ip?: string): Promise<Announcement> {
    const row = await this.prisma.announcement.create({
      data: { authorId: actor.id, ...fields(input) },
      include,
    });
    await this.trail(actor, 'announcement.created', row, ip);
    return toDto(row, actor);
  }

  async update(actor: RequestUser, id: string, input: AnnouncementData, ip?: string): Promise<Announcement> {
    const existing = await this.manageable(actor, id);
    const row = await this.prisma.announcement.update({
      where: { id: existing.id },
      data: fields(input),
      include,
    });
    await this.trail(actor, 'announcement.updated', row, ip);
    return toDto(row, actor);
  }

  async remove(actor: RequestUser, id: string, ip?: string): Promise<void> {
    const existing = await this.manageable(actor, id);
    await this.prisma.announcement.delete({ where: { id: existing.id } });
    await this.trail(actor, 'announcement.deleted', existing, ip);
  }

  private async manageable(actor: RequestUser, id: string) {
    const row = await this.prisma.announcement.findUnique({ where: { id }, include });
    if (!row || !canManage(row, actor)) throw notFound();
    return row;
  }

  private trail(actor: RequestUser, action: string, row: Row, ip?: string) {
    return this.audit.log({
      action,
      actorId: actor.id,
      targetType: 'Announcement',
      targetId: row.id,
      metadata: {
        actorRole: actor.role,
        announcementTitle: row.title,
        kind: row.kind,
        // When an admin edits or deletes someone else's announcement, keep who wrote it.
        ...(row.authorId !== actor.id ? { authorName: row.author.name } : {}),
      },
      ip,
    });
  }
}

/** Everyone, plus the student's level, plus (for A/L) their stream. */
export function audienceWhere(level: string | null, stream: string | null): Prisma.AnnouncementWhereInput {
  return {
    OR: [
      { audienceLevel: null },
      ...(level
        ? [{ audienceLevel: level, OR: [{ audienceStream: null }, ...(stream ? [{ audienceStream: stream }] : [])] }]
        : []),
    ],
  };
}

function fields(input: AnnouncementData) {
  const seminar = input.kind === 'SEMINAR';
  const level = input.audienceLevel ?? null;
  return {
    title: input.title,
    body: input.body,
    kind: input.kind,
    eventAt: seminar && input.eventAt ? new Date(input.eventAt) : null,
    joinUrl: seminar ? (input.joinUrl ?? null) : null,
    audienceLevel: level,
    audienceStream: level === 'AL' ? (input.audienceStream ?? null) : null,
  };
}

function canManage(row: Row, viewer: RequestUser) {
  return row.authorId === viewer.id || isAdminRole(viewer.role);
}

export function toDto(r: Row, viewer: RequestUser): Announcement {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    author: r.author,
    imageUrl: null,
    canManage: canManage(r, viewer),
    kind: r.kind as AnnouncementKind,
    eventAt: r.eventAt?.toISOString() ?? null,
    joinUrl: r.joinUrl,
    audienceLevel: r.audienceLevel as Level | null,
    audienceStream: r.audienceStream as Stream | null,
  };
}
