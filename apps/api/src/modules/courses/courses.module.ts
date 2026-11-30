import { Module } from '@nestjs/common';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { YouTubeService } from './youtube.service';

@Module({
  controllers: [CoursesController],
  providers: [CoursesService, YouTubeService],
  exports: [CoursesService, YouTubeService],
})
export class CoursesModule {}
