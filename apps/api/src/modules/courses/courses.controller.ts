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
  youtubeCheckSchema,
  type CourseCreateInput,
  type CourseListQuery,
  type CourseUpdateInput,
  type LessonCreateInput,
  type LessonUpdateInput,
  type ReorderInput,
  type UnitInput,
} from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { CoursesService } from './courses.service';
import { YouTubeService } from './youtube.service';

/**
 * Course authoring. Teachers manage their own courses; admins can view all and unpublish.
 *   GET    /courses/manage                 list (teacher: own, admin: all)
 *   GET    /courses/manage/:id             full course with units, lessons and video IDs
 *   POST   /courses                        create (teacher)
 *   PATCH  /courses/:id                    edit details (owner)
 *   PATCH  /courses/:id/publish            { isPublished } (owner; admins may only unpublish)
 *   DELETE /courses/:id                    delete if nobody has paid (owner)
 *   POST   /courses/:id/units              add unit
 *   PUT    /courses/:id/units/order        { ids } reorder units
 *   PATCH  /units/:id   DELETE /units/:id
 *   POST   /units/:id/lessons              add lesson
 *   PUT    /units/:id/lessons/order        { ids } reorder lessons
 *   PATCH  /lessons/:id DELETE /lessons/:id
 *   POST   /youtube/check                  { url } → title + thumbnail (teacher)
 * Mutations return the updated course tree.
 */
@Controller()
export class CoursesController {
  constructor(
    private readonly courses: CoursesService,
    private readonly youtube: YouTubeService,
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

  @Post('courses')
  @Roles('TEACHER')
  create(
    @CurrentUser() actor: RequestUser,
    @Body(new ZodValidationPipe(courseCreateSchema)) body: CourseCreateInput,
    @Req() req: Request,
  ) {
    return this.courses.create(actor, body, req.ip);
  }

  @Patch('courses/:id')
  @Roles('TEACHER')
  update(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(courseUpdateSchema)) body: CourseUpdateInput,
  ) {
    return this.courses.update(actor, id, body);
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
  @Roles('TEACHER')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.courses.remove(actor, id, req.ip);
  }

  @Post('courses/:id/units')
  @Roles('TEACHER')
  addUnit(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(unitSchema)) body: UnitInput,
  ) {
    return this.courses.addUnit(actor, id, body);
  }

  @Put('courses/:id/units/order')
  @Roles('TEACHER')
  reorderUnits(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reorderSchema)) body: ReorderInput,
  ) {
    return this.courses.reorderUnits(actor, id, body.ids);
  }

  @Patch('units/:id')
  @Roles('TEACHER')
  updateUnit(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(unitSchema)) body: UnitInput,
  ) {
    return this.courses.updateUnit(actor, id, body);
  }

  @Delete('units/:id')
  @Roles('TEACHER')
  removeUnit(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    return this.courses.removeUnit(actor, id);
  }

  @Post('units/:id/lessons')
  @Roles('TEACHER')
  addLesson(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(lessonCreateSchema)) body: LessonCreateInput,
  ) {
    return this.courses.addLesson(actor, id, body);
  }

  @Put('units/:id/lessons/order')
  @Roles('TEACHER')
  reorderLessons(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reorderSchema)) body: ReorderInput,
  ) {
    return this.courses.reorderLessons(actor, id, body.ids);
  }

  @Patch('lessons/:id')
  @Roles('TEACHER')
  updateLesson(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(lessonUpdateSchema)) body: LessonUpdateInput,
  ) {
    return this.courses.updateLesson(actor, id, body);
  }

  @Delete('lessons/:id')
  @Roles('TEACHER')
  removeLesson(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    return this.courses.removeLesson(actor, id);
  }

  @Post('youtube/check')
  @Roles('TEACHER')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  checkVideo(@Body(new ZodValidationPipe(youtubeCheckSchema)) body: { url: string | null }) {
    return this.youtube.check(body.url as string);
  }
}
