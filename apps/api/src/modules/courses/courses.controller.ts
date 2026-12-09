import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  courseCreateSchema,
  courseListQuerySchema,
  coursePublishSchema,
  courseUpdateSchema,
  lessonCreateSchema,
  lessonUpdateSchema,
  reorderSchema,
  unitSchema,
  unitUpdateSchema,
  youtubeCheckSchema,
  type CourseCreateInput,
  type CourseListQuery,
  type CourseUpdateInput,
  type LessonCreateInput,
  type LessonUpdateInput,
  type ReorderInput,
  type UnitInput,
  type UnitUpdateInput,
} from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { ActivityService } from '../audit/activity.service';
import { CoursesService } from './courses.service';
import { YouTubeService } from './youtube.service';

/** Teachers (their own courses) and admins (any course). */
const STAFF = ['TEACHER', 'ADMIN', 'SUPER_ADMIN'] as const;

/**
 * Course authoring. Teachers manage their own courses; admins can do the same on any course.
 * Every change is recorded in the activity trail (who, which role, which course).
 *   GET    /courses/manage                 list (teacher: own, admin: all)
 *   GET    /courses/manage/:id             full course with units, lessons and video IDs
 *   GET    /courses/manage/:id/activity    who changed what in this course
 *   POST   /courses                        create (teacher: own; admin: { teacherId } required)
 *   PATCH  /courses/:id                    edit details (owner or admin; only admins may change teacherId)
 *   PATCH  /courses/:id/publish            { isPublished } (owner or admin)
 *   DELETE /courses/:id                    delete if nobody has paid (owner or admin)
 *   POST   /courses/:id/units              add unit
 *   PUT    /courses/:id/units/order        { ids } reorder units
 *   PATCH  /units/:id   DELETE /units/:id
 *   POST   /units/:id/lessons              add lesson
 *   PUT    /units/:id/lessons/order        { ids } reorder lessons
 *   PATCH  /lessons/:id DELETE /lessons/:id
 *   POST   /youtube/check                  { url } → title + thumbnail
 * Mutations return the updated course tree.
 */
@Controller()
export class CoursesController {
  constructor(
    private readonly courses: CoursesService,
    private readonly youtube: YouTubeService,
    private readonly activity: ActivityService,
  ) {}

  @Get('courses/manage')
  @Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
  list(
    @CurrentUser() actor: RequestUser,
    @Query(new ZodValidationPipe(courseListQuerySchema)) query: CourseListQuery,
  ) {
    return this.courses.list(actor, query);
  }

  @Get('courses/manage/:id')
  @Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
  get(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    return this.courses.get(actor, id);
  }

  @Get('courses/manage/:id/activity')
  @Roles(...STAFF)
  async courseActivity(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    await this.courses.get(actor, id); // 404 unless the viewer may see the course
    return this.activity.forCourse(id);
  }

  @Post('courses')
  @Roles(...STAFF)
  create(
    @CurrentUser() actor: RequestUser,
    @Body(new ZodValidationPipe(courseCreateSchema)) body: CourseCreateInput,
    @Req() req: Request,
  ) {
    return this.courses.create(actor, body, req.ip);
  }

  @Patch('courses/:id')
  @Roles(...STAFF)
  update(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(courseUpdateSchema)) body: CourseUpdateInput,
    @Req() req: Request,
  ) {
    return this.courses.update(actor, id, body, req.ip);
  }

  @Patch('courses/:id/publish')
  @Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
  publish(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(coursePublishSchema)) body: { isPublished: boolean },
    @Req() req: Request,
  ) {
    return this.courses.setPublished(actor, id, body.isPublished, req.ip);
  }

  @Delete('courses/:id')
  @Roles(...STAFF)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.courses.remove(actor, id, req.ip);
  }

  @Post('courses/:id/units')
  @Roles(...STAFF)
  addUnit(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(unitSchema)) body: UnitInput,
    @Req() req: Request,
  ) {
    return this.courses.addUnit(actor, id, body, req.ip);
  }

  @Put('courses/:id/units/order')
  @Roles(...STAFF)
  reorderUnits(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reorderSchema)) body: ReorderInput,
    @Req() req: Request,
  ) {
    return this.courses.reorderUnits(actor, id, body.ids, req.ip);
  }

  @Patch('units/:id')
  @Roles(...STAFF)
  updateUnit(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(unitUpdateSchema)) body: UnitUpdateInput,
    @Req() req: Request,
  ) {
    return this.courses.updateUnit(actor, id, body, req.ip);
  }

  @Delete('units/:id')
  @Roles(...STAFF)
  removeUnit(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.courses.removeUnit(actor, id, req.ip);
  }

  @Post('units/:id/lessons')
  @Roles(...STAFF)
  addLesson(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(lessonCreateSchema)) body: LessonCreateInput,
    @Req() req: Request,
  ) {
    return this.courses.addLesson(actor, id, body, req.ip);
  }

  @Put('units/:id/lessons/order')
  @Roles(...STAFF)
  reorderLessons(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reorderSchema)) body: ReorderInput,
    @Req() req: Request,
  ) {
    return this.courses.reorderLessons(actor, id, body.ids, req.ip);
  }

  @Patch('lessons/:id')
  @Roles(...STAFF)
  updateLesson(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(lessonUpdateSchema)) body: LessonUpdateInput,
    @Req() req: Request,
  ) {
    return this.courses.updateLesson(actor, id, body, req.ip);
  }

  @Delete('lessons/:id')
  @Roles(...STAFF)
  removeLesson(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.courses.removeLesson(actor, id, req.ip);
  }

  @Post('youtube/check')
  @Roles(...STAFF)
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  checkVideo(@Body(new ZodValidationPipe(youtubeCheckSchema)) body: { url: string | null }) {
    return this.youtube.check(body.url as string);
  }
}
