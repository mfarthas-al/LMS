import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { YouTubeService } from './youtube.service';

/** Videos YouTube didn't return a length for are not asked about again for this long. */
const RETRY_AFTER_MS = 6 * 60 * 60 * 1000;
/** At most this many lessons are looked up per page load. */
const MAX_PER_FILL = 100;

/**
 * Keeps Lesson.durationSeconds filled in. Lengths are looked up when a lesson's video is saved,
 * and any still missing (older lessons, or YouTube was down) are filled the next time the subject
 * is opened. Without a YouTube API key this does nothing; the player then reports the length.
 */
@Injectable()
export class LessonDurationsService {
  private readonly missed = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly youtube: YouTubeService,
  ) {}

  /** Length of one video, or null if unknown. */
  async lookup(videoId: string | null | undefined): Promise<number | null> {
    if (!videoId) return null;
    return (await this.youtube.durations([videoId])).get(videoId) ?? null;
  }

  /** Fills lengths for a subject's lessons that have a video but no length yet. Never throws. */
  async fillMissing(courseId: string): Promise<void> {
    try {
      const now = Date.now();
      const lessons = await this.prisma.lesson.findMany({
        where: { unit: { courseId }, youtubeVideoId: { not: null }, durationSeconds: null },
        select: { id: true, youtubeVideoId: true },
        take: MAX_PER_FILL,
      });
      const todo = lessons.filter((l) => (this.missed.get(l.youtubeVideoId!) ?? 0) < now);
      if (todo.length === 0) return;
      const found = await this.youtube.durations(todo.map((l) => l.youtubeVideoId!));
      for (const l of todo) {
        const seconds = found.get(l.youtubeVideoId!);
        if (seconds) {
          await this.prisma.lesson.updateMany({
            where: { id: l.id, durationSeconds: null },
            data: { durationSeconds: seconds },
          });
        } else {
          this.missed.set(l.youtubeVideoId!, now + RETRY_AFTER_MS);
        }
      }
    } catch {
      /* lengths are a nice-to-have; never fail the page because of them */
    }
  }
}
