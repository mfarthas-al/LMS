import { Module } from '@nestjs/common';
import { CoursesModule } from '../courses/courses.module';
import { VideoAccessController } from './video-access.controller';
import { VideoAccessService } from './video-access.service';

@Module({
  imports: [CoursesModule],
  controllers: [VideoAccessController],
  providers: [VideoAccessService],
  exports: [VideoAccessService],
})
export class VideoAccessModule {}
