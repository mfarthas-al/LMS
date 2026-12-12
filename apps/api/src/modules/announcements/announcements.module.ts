import { Module } from '@nestjs/common';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';
import { FeedController } from './feed.controller';
import { FeedService } from './feed.service';

@Module({
  controllers: [AnnouncementsController, FeedController],
  providers: [AnnouncementsService, FeedService],
})
export class AnnouncementsModule {}
