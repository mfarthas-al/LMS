import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  ACTIVITY_CATEGORY_PREFIXES,
  ROLES,
  type ActivityEntry,
  type ActivityQuery,
  type Paginated,
  type Role,
} from '@lms/shared';
import { PrismaService } from '../../database/prisma.service';

const include = { actor: { select: { id: true, name: true, role: true } } } satisfies Prisma.AuditLogInclude;
type Row = Prisma.AuditLogGetPayload<{ include: typeof include }>;

/** Reads the audit log as an activity trail: who did what, with which role, on which course. */
@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ActivityQuery, opts: { hideFinance?: boolean } = {}): Promise<Paginated<ActivityEntry>> {
    const and: Prisma.AuditLogWhereInput[] = [];
    if (opts.hideFinance) and.push({ NOT: { action: { startsWith: 'finance.' } } });
    if (query.category) {
      and.push({ OR: ACTIVITY_CATEGORY_PREFIXES[query.category].map((p) => ({ action: { startsWith: p } })) });
    }
    if (query.actorRole) and.push({ actor: { role: query.actorRole } });
    if (query.actorId) and.push({ actorId: query.actorId });
    if (query.courseId) and.push(courseFilter(query.courseId));
    if (query.search) {
      and.push({
        actor: {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      });
    }
    const where: Prisma.AuditLogWhereInput = and.length ? { AND: and } : {};

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        include,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map(toEntry), total, page: query.page, pageSize: query.pageSize };
  }

  /** The latest changes to one course, its units and its lessons. */
  async forCourse(courseId: string, take = 50): Promise<ActivityEntry[]> {
    const rows = await this.prisma.auditLog.findMany({
      // A subject's own trail is shown to its teacher: never include finance entries there.
      where: { AND: [courseFilter(courseId), { NOT: { action: { startsWith: 'finance.' } } }] },
      include,
      orderBy: { createdAt: 'desc' },
      take,
    });
    return rows.map(toEntry);
  }
}

function courseFilter(courseId: string): Prisma.AuditLogWhereInput {
  return {
    OR: [
      { targetType: 'Course', targetId: courseId },
      { metadata: { path: ['courseId'], equals: courseId } },
    ],
  };
}

function toEntry(r: Row): ActivityEntry {
  const meta = (r.metadata && typeof r.metadata === 'object' && !Array.isArray(r.metadata) ? r.metadata : {}) as Record<
    string,
    unknown
  >;
  const details: ActivityEntry['details'] = {};
  for (const [k, v] of Object.entries(meta)) {
    if (k === 'actorRole') continue;
    if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) details[k] = v as string | number | boolean | null;
  }
  // Prefer the role saved at the time of the action; older entries fall back to the current role.
  const savedRole = typeof meta.actorRole === 'string' && (ROLES as readonly string[]).includes(meta.actorRole)
    ? (meta.actorRole as Role)
    : null;
  return {
    id: r.id,
    action: r.action,
    createdAt: r.createdAt.toISOString(),
    actor: r.actor ? { id: r.actor.id, name: r.actor.name, role: savedRole ?? r.actor.role } : null,
    targetType: r.targetType,
    targetId: r.targetId,
    details,
  };
}
