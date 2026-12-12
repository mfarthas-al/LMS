import { Body, Controller, Get, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  profileUpdateSchema,
  staffDetailsSchema,
  studentDetailsSchema,
  type ProfileUpdate,
} from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { UsersService } from './users.service';

/**
 * The signed-in user's own details:
 *   GET   /me/profile   phone, gender, grade, stream, medium, postal address
 *   PATCH /me/profile   change any of them (address null removes it)
 *   POST  /me/details   "Complete your profile": students send phone, gender, grade, (stream), medium;
 *                       teachers and admins phone and gender
 */
@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('profile')
  profile(@CurrentUser() user: RequestUser) {
    return this.users.profile(user.id);
  }

  @Patch('profile')
  update(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(profileUpdateSchema)) body: ProfileUpdate,
    @Req() req: Request,
  ) {
    return this.users.updateProfile(user, body, req.ip);
  }

  @Post('details')
  async details(@CurrentUser() user: RequestUser, @Body() body: unknown, @Req() req: Request) {
    const schema = user.role === 'STUDENT' ? studentDetailsSchema : staffDetailsSchema;
    const input = new ZodValidationPipe(schema).transform(body) as ProfileUpdate;
    await this.users.updateProfile(user, input, req.ip);
    return this.users.toAuthUser((await this.users.findById(user.id))!);
  }
}
