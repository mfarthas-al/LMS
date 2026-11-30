import { Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { catalogQuerySchema, type CatalogQuery } from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { EnrollmentsService } from './enrollments.service';

/**
 *   GET  /catalog/courses             published courses + the viewer's status for each
 *   GET  /catalog/courses/:id         course page (outline, price, viewer status)
 *   POST /catalog/courses/:id/enroll  free courses only (student)
 *   GET  /me/courses                  the student's enrolled courses
 */
@Controller()
export class EnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  @Get('catalog/courses')
  catalog(@CurrentUser() actor: RequestUser, @Query(new ZodValidationPipe(catalogQuerySchema)) query: CatalogQuery) {
    return this.enrollments.catalog(actor, query);
  }

  @Get('catalog/courses/:id')
  course(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    return this.enrollments.course(actor, id);
  }

  @Post('catalog/courses/:id/enroll')
  @Roles('STUDENT')
  @HttpCode(HttpStatus.OK)
  enrollFree(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.enrollments.enrollFree(actor, id, req.ip);
  }

  @Get('me/courses')
  @Roles('STUDENT')
  myCourses(@CurrentUser() actor: RequestUser) {
    return this.enrollments.myCourses(actor);
  }
}
