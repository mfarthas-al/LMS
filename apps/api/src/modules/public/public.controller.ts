import { Controller, Get, Header } from '@nestjs/common';
import type { HomeData } from '@lms/shared';
import { Public } from '../../common/decorators/public.decorator';
import { PublicService } from './public.service';

/**
 * Signed-out endpoints for the marketing pages.
 *   GET /public/home   home page data (published courses, teachers, counts)
 */
@Controller('public')
export class PublicController {
  constructor(private readonly publicData: PublicService) {}

  @Public()
  @Get('home')
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  home(): Promise<HomeData> {
    return this.publicData.home();
  }
}
