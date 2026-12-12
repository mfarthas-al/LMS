import { Controller, Get, Header, Query } from '@nestjs/common';
import {
  financeRangeSchema,
  teacherPaymentsQuerySchema,
  type FinanceRange,
  type TeacherPaymentsQuery,
} from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { FinanceService } from './finance.service';

/**
 * A teacher's own money (always the signed-in user's; there is no teacher id to change):
 *   GET /teacher/earnings    ?from=&to=   tiles, monthly trend, earnings by subject
 *   GET /teacher/payments    ?status=&courseId=&search=&from=&to=&page=   payments on my subjects
 *   GET /teacher/statement   ?from=&to=   earnings and payouts with running balance
 * Admins who teach a subject see their own figures here too.
 */
@Controller('teacher')
@Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
export class TeacherFinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('earnings')
  @Header('Cache-Control', 'no-store')
  earnings(@CurrentUser() actor: RequestUser, @Query(new ZodValidationPipe(financeRangeSchema)) range: FinanceRange) {
    return this.finance.teacherEarnings(actor.id, range);
  }

  @Get('payments')
  @Header('Cache-Control', 'no-store')
  payments(
    @CurrentUser() actor: RequestUser,
    @Query(new ZodValidationPipe(teacherPaymentsQuerySchema)) query: TeacherPaymentsQuery,
  ) {
    return this.finance.teacherPayments(actor.id, query);
  }

  @Get('statement')
  @Header('Cache-Control', 'no-store')
  statement(@CurrentUser() actor: RequestUser, @Query(new ZodValidationPipe(financeRangeSchema)) range: FinanceRange) {
    return this.finance.statement(actor.id, range);
  }
}
