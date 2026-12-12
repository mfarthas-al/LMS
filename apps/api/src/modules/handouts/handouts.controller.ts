import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { handoutListQuerySchema, type HandoutListQuery } from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { HandoutsService } from './handouts.service';

/**
 * Printed handouts:
 *   POST   /units/:id/handout      student asks for a unit's handout (needs a profile address)
 *   DELETE /units/:id/handout      student cancels before it's posted
 *   GET    /handouts?status=       teachers (their subjects) and admins (all)
 *   POST   /handouts/:id/posted    mark as posted
 */
@Controller()
export class HandoutsController {
  constructor(private readonly handouts: HandoutsService) {}

  @Post('units/:id/handout')
  @Roles('STUDENT')
  request(@CurrentUser() student: RequestUser, @Param('id') unitId: string, @Req() req: Request) {
    return this.handouts.request(student, unitId, req.ip);
  }

  @Delete('units/:id/handout')
  @Roles('STUDENT')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@CurrentUser() student: RequestUser, @Param('id') unitId: string, @Req() req: Request) {
    return this.handouts.cancel(student, unitId, req.ip);
  }

  @Get('handouts')
  @Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
  list(
    @CurrentUser() actor: RequestUser,
    @Query(new ZodValidationPipe(handoutListQuerySchema)) query: HandoutListQuery,
  ) {
    return this.handouts.list(actor, query);
  }

  @Post('handouts/:id/posted')
  @Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  posted(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.handouts.markPosted(actor, id, req.ip);
  }
}
