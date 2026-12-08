import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  isAdminRole,
  type Announcement,
  type AnnouncementInput,
  type AnnouncementListQuery,
  type Paginated,
} from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';

const include = { author: { select: { id: true, name: true, role: true } } } satisfies Prisma.AnnouncementInclude;
type Row = Prisma.AnnouncementGetPayload<{ include: typeof include }>;

const notFound = () => new NotFoundException({ code: 'ANNOUNCEMENT_NOT_FOUND', message: 'Announcement not found' });

/**
 * Announcements go to everyone (all signed-in users), e.g. a seminar open to all students.
 * Admins and teachers post them. The author can edit or delete their own; admins can edit or
 * delete any. Every change is in the activity trail with the actor's role.
 */
@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(viewer: RequestUser, query: AnnouncementListQuery): Promise<Paginated<Announcement>> {
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.announcement.count(),
      this.prisma.announcement.findMany({
        include,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map((r) => toDto(r, viewer)), total, page: query.page, pageSize: query.pageSize };
  }

  async create(actor: RequestUser, input: AnnouncementInput, ip?: string): Promise<Announcement> {
    const row = await this.prisma.announcement.create({
      data: { authorId: actor.id, title: input.title, body: input.body },
      include,
    });
    await this.trail(actor, 'announcement.created', row, ip);
    return toDto(row, actor);
  }

  async update(actor: RequestUser, id: string, input: AnnouncementInput, ip?: string): Promise<Announcement> {
    const existing = await this.manageable(actor, id);
    const row = await this.prisma.announcement.update({
      where: { id: existing.id },
      data: { title: input.title, body: input.body },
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
        // When an admin edits or deletes someone else's announcement, keep who wrote it.
        ...(row.authorId !== actor.id ? { authorName: row.author.name } : {}),
      },
      ip,
    });
  }
}

function canManage(row: Row, viewer: RequestUser) {
  return row.authorId === viewer.id || isAdminRole(viewer.role);
}

function toDto(r: Row, viewer: RequestUser): Announcement {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    author: r.author,
    imageUrl: null,
    canManage: canManage(r, viewer),
  };
}
