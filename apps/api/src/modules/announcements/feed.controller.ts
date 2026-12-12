import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { feedDismissSchema, type FeedDismissInput } from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { FeedService } from './feed.service';

/**
 * Student dashboard "For you" cards:
 *   GET  /me/feed           new lessons for the student's grade + upcoming seminars
 *   POST /me/feed/dismiss   { key } close a card
 */
@Controller('me/feed')
@Roles('STUDENT')
export class FeedController {
  constructor(private readonly feed: FeedService) {}

  @Get()
  get(@CurrentUser() student: RequestUser) {
    return this.feed.feed(student);
  }

  @Post('dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  dismiss(@CurrentUser() student: RequestUser, @Body(new ZodValidationPipe(feedDismissSchema)) body: FeedDismissInput) {
    return this.feed.dismiss(student, body.key);
  }
}
