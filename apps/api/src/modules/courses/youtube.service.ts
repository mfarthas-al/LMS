import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { youTubeThumbnailUrl, type YouTubeCheckResult } from '@lms/shared';

const OEMBED = 'https://www.youtube.com/oembed';
const TIMEOUT_MS = 5000;

/**
 * Looks a video up through YouTube's public oEmbed endpoint (no API key needed).
 * Public and Unlisted videos resolve; Private, deleted or embed-disabled ones don't.
 * oEmbed can't tell Public from Unlisted, so the UI reminds teachers to choose Unlisted.
 */
@Injectable()
export class YouTubeService {
  private readonly logger = new Logger(YouTubeService.name);

  async check(videoId: string): Promise<YouTubeCheckResult> {
    const url = `${OEMBED}?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
    let res: Response;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (err) {
      this.logger.warn(`YouTube oEmbed unreachable: ${(err as Error).message}`);
      throw new ServiceUnavailableException({
        code: 'YOUTUBE_UNREACHABLE',
        message: 'Could not reach YouTube to check this video. Try again shortly.',
      });
    }

    if (res.ok) {
      const body = (await res.json()) as { title?: string; author_name?: string };
      return {
        videoId,
        title: body.title ?? 'Untitled video',
        authorName: body.author_name ?? null,
        thumbnailUrl: youTubeThumbnailUrl(videoId),
      };
    }

    const message =
      res.status === 401 || res.status === 403
        ? 'This video is Private or does not allow embedding. Set it to Unlisted and allow embedding on YouTube.'
        : 'YouTube could not find this video. Check the link.';
    throw new BadRequestException({
      code: 'VIDEO_UNAVAILABLE',
      message,
      fieldErrors: { youtubeUrl: [message] },
    });
  }

  /**
   * Used when a lesson is saved: rejects unavailable videos, but lets the save through
   * if YouTube itself can't be reached so teachers aren't blocked by an outage.
   */
  async assertUsable(videoId: string): Promise<void> {
    try {
      await this.check(videoId);
    } catch (err) {
      if (err instanceof ServiceUnavailableException) return;
      throw err;
    }
  }
}
