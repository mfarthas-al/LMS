import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  announcementListQuerySchema,
  announcementSchema,
  type AnnouncementData,
  type AnnouncementListQuery,
} from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { AnnouncementsService } from './announcements.service';

/**
 * Announcements (students only get the ones meant for their level / stream):
 *   GET    /announcements        any signed-in user, newest first
 *   GET    /announcements?kind=SEMINAR&from=ISO   seminars from a date (calendar)
 *   POST   /announcements        { title, body, kind, eventAt?, joinUrl?, audienceLevel?, audienceStream? }
 *   PATCH  /announcements/:id    author or admin
 *   DELETE /announcements/:id    author or admin
 */
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  list(
    @CurrentUser() viewer: RequestUser,
    @Query(new ZodValidationPipe(announcementListQuerySchema)) query: AnnouncementListQuery,
  ) {
    return this.announcements.list(viewer, query);
  }

  @Post()
  @Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
  create(
    @CurrentUser() actor: RequestUser,
    @Body(new ZodValidationPipe(announcementSchema)) body: AnnouncementData,
    @Req() req: Request,
  ) {
    return this.announcements.create(actor, body, req.ip);
  }

  @Patch(':id')
  @Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
  update(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(announcementSchema)) body: AnnouncementData,
    @Req() req: Request,
  ) {
    return this.announcements.update(actor, id, body, req.ip);
  }

  @Delete(':id')
  @Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.announcements.remove(actor, id, req.ip);
  }
}
