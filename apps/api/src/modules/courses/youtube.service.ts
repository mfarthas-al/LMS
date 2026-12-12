import { BadRequestException, Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { youTubeThumbnailUrl, type YouTubeCheckResult } from '@lms/shared';

const OEMBED = 'https://www.youtube.com/oembed';
const DATA_API = 'https://www.googleapis.com/youtube/v3/videos';
const TIMEOUT_MS = 5000;
/** The Data API takes up to 50 video IDs per request. */
const BATCH = 50;

/** "PT1H2M3S" / "P1DT2M" → seconds. Returns null for anything else (or a zero-length live stream). */
export function parseIsoDuration(value: string | undefined | null): number | null {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value ?? '');
  if (!m) return null;
  const n = (i: number) => Number(m[i] ?? 0);
  const total = n(1) * 86400 + n(2) * 3600 + n(3) * 60 + n(4);
  return total > 0 ? total : null;
}

/**
 * Looks a video up through YouTube's public oEmbed endpoint (no API key needed).
 * Public and Unlisted videos resolve; Private, deleted or embed-disabled ones don't.
 * oEmbed can't tell Public from Unlisted, so the UI reminds teachers to choose Unlisted.
 */
@Injectable()
export class YouTubeService {
  private readonly logger = new Logger(YouTubeService.name);
  private readonly apiKey: string | null;

  constructor(@Optional() config?: ConfigService) {
    this.apiKey = config?.get<string>('YOUTUBE_API_KEY') || null;
  }

  /**
   * Video lengths in seconds, from the YouTube Data API (needs YOUTUBE_API_KEY).
   * Videos YouTube doesn't return (deleted, private) are left out. Never throws: without a key,
   * or if YouTube can't be reached, the result is just empty and the player fills lengths in later.
   */
  async durations(videoIds: string[]): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    const ids = [...new Set(videoIds)];
    if (!this.apiKey || ids.length === 0) return out;
    for (let i = 0; i < ids.length; i += BATCH) {
      const chunk = ids.slice(i, i + BATCH);
      const url = `${DATA_API}?part=contentDetails&id=${chunk.map(encodeURIComponent).join(',')}&key=${encodeURIComponent(this.apiKey)}`;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (!res.ok) {
          this.logger.warn(`YouTube Data API returned ${res.status}`);
          break;
        }
        const body = (await res.json()) as { items?: { id?: string; contentDetails?: { duration?: string } }[] };
        for (const item of body.items ?? []) {
          const seconds = parseIsoDuration(item.contentDetails?.duration);
          if (item.id && seconds) out.set(item.id, seconds);
        }
      } catch (err) {
        this.logger.warn(`YouTube Data API unreachable: ${(err as Error).message}`);
        break;
      }
    }
    return out;
  }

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
