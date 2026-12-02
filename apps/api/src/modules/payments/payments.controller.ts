import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  adminPaymentListSchema,
  bankDetailsSchema,
  paymentRejectSchema,
  SLIP_MAX_BYTES,
  slipUploadSchema,
  type AdminPaymentListQuery,
  type BankDetailsInput,
  type SlipUploadInput,
} from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { ManualPaymentService } from './manual/manual-payment.service';
import { SettingsService } from './settings.service';

/**
 * Student:
 *   GET  /payments/bank-details     where to pay
 *   POST /payments/manual           multipart: slip (file) + courseId, reference, amount, paidAt
 *   GET  /payments/mine             payment history
 *   GET  /payments/:id/slip         the slip file (its student or an admin)
 * Admin:
 *   GET  /admin/payments                 ?status=PENDING_REVIEW&search=
 *   POST /admin/payments/:id/approve     → enrollment
 *   POST /admin/payments/:id/reject      { reason }
 *   PUT  /admin/settings/bank-details
 */
@Controller()
export class PaymentsController {
  constructor(
    private readonly manual: ManualPaymentService,
    private readonly settings: SettingsService,
  ) {}

  @Get('payments/bank-details')
  bankDetails() {
    return this.settings.bankDetails();
  }

  @Post('payments/manual')
  @Roles('STUDENT')
  // Per IP; schools and mobile networks put many students behind one address.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  // One part only, a little over the limit so the service can answer with a friendly message.
  @UseInterceptors(
    // No storage/dest option = kept in memory (file.buffer); it is checked, then written by StorageService.
    FileInterceptor('slip', { limits: { fileSize: SLIP_MAX_BYTES + 1, files: 1, fields: 10 } }),
  )
  submit(
    @CurrentUser() actor: RequestUser,
    @Body(new ZodValidationPipe(slipUploadSchema)) body: SlipUploadInput,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req: Request,
  ) {
    return this.manual.submit(actor, body, file, req.ip);
  }

  @Get('payments/mine')
  @Roles('STUDENT')
  mine(@CurrentUser() actor: RequestUser) {
    return this.manual.mine(actor);
  }

  @Get('payments/:id/slip')
  slip(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Res({ passthrough: true }) res: Response) {
    return this.manual.slip(actor, id, res);
  }

  @Get('admin/payments')
  @Roles('ADMIN', 'SUPER_ADMIN')
  list(@Query(new ZodValidationPipe(adminPaymentListSchema)) query: AdminPaymentListQuery) {
    return this.manual.list(query);
  }

  @Post('admin/payments/:id/approve')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  approve(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Req() req: Request) {
    return this.manual.approve(actor, id, req.ip);
  }

  @Post('admin/payments/:id/reject')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(paymentRejectSchema)) body: { reason: string },
    @Req() req: Request,
  ) {
    return this.manual.reject(actor, id, body.reason, req.ip);
  }

  @Put('admin/settings/bank-details')
  @Roles('ADMIN', 'SUPER_ADMIN')
  setBankDetails(
    @CurrentUser() actor: RequestUser,
    @Body(new ZodValidationPipe(bankDetailsSchema)) body: BankDetailsInput,
    @Req() req: Request,
  ) {
    return this.settings.setBankDetails(actor.id, body, req.ip);
  }
}
