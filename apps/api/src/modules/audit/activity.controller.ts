import { Controller, Get, Query } from '@nestjs/common';
import { activityQuerySchema, type ActivityQuery } from '@lms/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ActivityService } from './activity.service';

/**
 * Activity trail for admins:
 *   GET /admin/activity   ?category=content&actorRole=TEACHER&courseId=&search=&page=
 */
@Controller('admin/activity')
@Roles('ADMIN', 'SUPER_ADMIN')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get()
  list(@Query(new ZodValidationPipe(activityQuerySchema)) query: ActivityQuery) {
    return this.activity.list(query);
  }
}
