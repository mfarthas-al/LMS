import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  playbackProgressSchema,
  playbackReportSchema,
  playbackStartSchema,
  type PlaybackProgressInput,
  type PlaybackReportReason,
  type PlaybackStartInput,
} from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { VideoAccessService } from './video-access.service';

/**
 * Lesson viewing (any signed-in role; access is decided per lesson in VideoAccessService):
 *   GET    /learn/lessons/:id                     lesson + course outline (no video IDs)
 *   POST   /learn/lessons/:id/playback            { takeOver? } → playback grant with the video ID
 *   GET    /learn/continue                        student's unfinished lessons
 *   POST   /learn/playback/:playbackId/heartbeat  { position?, duration?, ranges? } keep alive and
 *                                                 record progress; 409 = another device took over
 *   DELETE /learn/playback/:playbackId            stop
 *   POST   /learn/playback/:playbackId/report     { reason } player detected tampering
 * Responses are never cached.
 */
@Controller('learn')
export class VideoAccessController {
  constructor(private readonly video: VideoAccessService) {}

  /** Students' started-but-unfinished lessons, for "Continue watching". */
  @Get('continue')
  @Header('Cache-Control', 'no-store')
  continueWatching(@CurrentUser() actor: RequestUser) {
    return this.video.continueWatching(actor);
  }

  @Get('lessons/:id')
  @Header('Cache-Control', 'no-store')
  lesson(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    return this.video.lesson(actor, id);
  }

  @Post('lessons/:id/playback')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  start(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(playbackStartSchema)) body: PlaybackStartInput,
    @Req() req: Request,
  ) {
    return this.video.start(actor, id, body.takeOver, req.ip);
  }

  // Every 5 s per watching student: exempt from the per-IP limit, or a school sharing one IP would
  // hit it. Still requires a signed-in user and only touches that user's own playback slot.
  // Body (optional): the parts watched since the last heartbeat; returns the lesson's progress.
  @SkipThrottle()
  @Post('playback/:playbackId/heartbeat')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async heartbeat(
    @CurrentUser() actor: RequestUser,
    @Param('playbackId') playbackId: string,
    @Body(new ZodValidationPipe(playbackProgressSchema)) body: PlaybackProgressInput,
  ) {
    return { progress: await this.video.heartbeat(actor, playbackId, body ?? {}) };
  }

  @Delete('playback/:playbackId')
  @HttpCode(HttpStatus.NO_CONTENT)
  stop(@CurrentUser() actor: RequestUser, @Param('playbackId') playbackId: string) {
    return this.video.stop(actor, playbackId);
  }

  @Post('playback/:playbackId/report')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  report(
    @CurrentUser() actor: RequestUser,
    @Param('playbackId') playbackId: string,
    @Body(new ZodValidationPipe(playbackReportSchema)) body: { reason: PlaybackReportReason },
    @Req() req: Request,
  ) {
    return this.video.report(actor, playbackId, body.reason, req.ip);
  }
}
