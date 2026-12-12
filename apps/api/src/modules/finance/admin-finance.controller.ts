import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import {
  courseShareSchema,
  expenseListQuerySchema,
  expenseSchema,
  financeRangeSchema,
  payoutAdjustmentSchema,
  payoutCreateSchema,
  payoutListQuerySchema,
  SLIP_MAX_BYTES,
  teacherShareSchema,
  type CourseShareInput,
  type ExpenseInput,
  type ExpenseListQuery,
  type FinanceRange,
  type PayoutAdjustmentInput,
  type PayoutCreateInput,
  type PayoutListQuery,
  type TeacherShareInput,
} from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { FinanceService } from './finance.service';

const receiptUpload = FileInterceptor('receipt', { limits: { fileSize: SLIP_MAX_BYTES + 1, files: 1, fields: 10 } });

/**
 * Platform finance, super admin only:
 *   GET    /admin/finance                      ?from=&to=  income, shares, expenses, profit, dues
 *   PUT    /admin/teachers/:id/share           { sharePercent | null }
 *   PUT    /admin/courses/:id/share            { teacherSharePercent | null }
 *   GET    /admin/teachers/:id/statement       ?from=&to=
 *   GET    /admin/payouts                      ?teacherId=&page=
 *   POST   /admin/payouts                      record a transfer
 *   POST   /admin/payouts/adjustments          correct a past payout (new entry, never an edit)
 *   GET    /admin/expenses                     ?from=&to=&category=
 *   POST   /admin/expenses                     multipart: fields + optional "receipt"
 *   PATCH  /admin/expenses/:id                 multipart: fields + optional new "receipt"
 *   DELETE /admin/expenses/:id                 hide (kept for the books)
 *   GET    /admin/expenses/:id/receipt
 */
@Controller('admin')
@Roles('SUPER_ADMIN')
export class AdminFinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('finance')
  @Header('Cache-Control', 'no-store')
  overview(@Query(new ZodValidationPipe(financeRangeSchema)) range: FinanceRange) {
    return this.finance.overview(range);
  }

  @Put('teachers/:id/share')
  @HttpCode(HttpStatus.NO_CONTENT)
  teacherShare(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(teacherShareSchema)) body: TeacherShareInput,
    @Req() req: Request,
  ) {
    return this.finance.setTeacherShare(actor, id, body.sharePercent, req.ip);
  }

  @Put('courses/:id/share')
  @HttpCode(HttpStatus.NO_CONTENT)
  courseShare(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(courseShareSchema)) body: CourseShareInput,
    @Req() req: Request,
  ) {
    return this.finance.setCourseShare(actor, id, body.teacherSharePercent, req.ip);
  }

  @Get('teachers/:id/statement')
  @Header('Cache-Control', 'no-store')
  statement(@Param('id') id: string, @Query(new ZodValidationPipe(financeRangeSchema)) range: FinanceRange) {
    return this.finance.statement(id, range);
  }

  @Get('payouts')
  @Header('Cache-Control', 'no-store')
  payouts(@Query(new ZodValidationPipe(payoutListQuerySchema)) query: PayoutListQuery) {
    return this.finance.payouts(query);
  }

  @Post('payouts')
  recordPayout(
    @CurrentUser() actor: RequestUser,
    @Body(new ZodValidationPipe(payoutCreateSchema)) body: PayoutCreateInput,
    @Req() req: Request,
  ) {
    return this.finance.recordPayout(actor, body, req.ip);
  }

  @Post('payouts/adjustments')
  adjustPayout(
    @CurrentUser() actor: RequestUser,
    @Body(new ZodValidationPipe(payoutAdjustmentSchema)) body: PayoutAdjustmentInput,
    @Req() req: Request,
  ) {
    return this.finance.adjustPayout(actor, body, req.ip);
  }

  @Get('expenses')
  @Header('Cache-Control', 'no-store')
  expenses(@Query(new ZodValidationPipe(expenseListQuerySchema)) query: ExpenseListQuery) {
    return this.finance.expenses(query);
  }

  @Post('expenses')
  @UseInterceptors(receiptUpload)
  addExpense(
    @CurrentUser() actor: RequestUser,
    @Body(new ZodValidationPipe(expenseSchema)) body: ExpenseInput,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req: Request,
  ) {
    return this.finance.addExpense(actor, body, file, req.ip);
  }

  @Patch('expenses/:id')
  @UseInterceptors(receiptUpload)
  updateExpense(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(expenseSchema)) body: ExpenseInput,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req: Request,
  ) {
    return this.finance.updateExpense(actor, id, body, file, req.ip);
  }

  @Delete('expenses/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteExpense(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.finance.deleteExpense(actor, id, req.ip);
  }

  @Get('expenses/:id/receipt')
  receipt(@Param('id') id: string, @Res({ passthrough: true }) res: Response) {
    return this.finance.receipt(id, res);
  }
}
