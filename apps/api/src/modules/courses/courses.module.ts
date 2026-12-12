import { Module } from '@nestjs/common';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { LessonDurationsService } from './lesson-durations.service';
import { YouTubeService } from './youtube.service';

@Module({
  controllers: [CoursesController],
  providers: [CoursesService, YouTubeService, LessonDurationsService],
  exports: [CoursesService, YouTubeService, LessonDurationsService],
})
export class CoursesModule {}
