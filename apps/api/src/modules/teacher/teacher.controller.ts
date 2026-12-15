import { Controller, Get, Query } from '@nestjs/common';
import { teacherStudentsQuerySchema, type TeacherStudentsQuery } from '@lms/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { RequestUser } from '../../common/types/request-user';
import { TeacherService } from './teacher.service';

/**
 * Teacher's own students (no payment details):
 *   GET /teacher/students   ?courseId=&search=&page=   students enrolled in my courses
 *   GET /teacher/overview   { students, enrollments }
 */
@Controller('teacher')
@Roles('TEACHER', 'ADMIN', 'SUPER_ADMIN')
export class TeacherController {
  constructor(private readonly teacher: TeacherService) {}

  @Get('students')
  students(
    @CurrentUser() actor: RequestUser,
    @Query(new ZodValidationPipe(teacherStudentsQuerySchema)) query: TeacherStudentsQuery,
  ) {
    return this.teacher.students(actor, query);
  }

  @Get('overview')
  overview(@CurrentUser() actor: RequestUser) {
    return this.teacher.overview(actor);
  }
}
