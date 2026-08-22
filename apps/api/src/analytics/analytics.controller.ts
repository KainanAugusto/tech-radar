import { Controller, Get, Header, Inject, Query } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { TrendingQueryDto } from './dto/trending-query.dto';
import { HiddenGemsQueryDto } from './dto/hidden-gems-query.dto';

const CACHE_HEADER = 'public, max-age=1800, stale-while-revalidate=86400';

@Controller()
export class AnalyticsController {
  constructor(@Inject(AnalyticsService) private readonly analytics: AnalyticsService) {}

  @Get('stats')
  @Header('Cache-Control', CACHE_HEADER)
  getStats() {
    return this.analytics.getStats();
  }

  @Get('trending')
  @Header('Cache-Control', CACHE_HEADER)
  getTrending(@Query() query: TrendingQueryDto) {
    return this.analytics.getTrending(query.window, query.limit);
  }

  @Get('hidden-gems')
  @Header('Cache-Control', CACHE_HEADER)
  getHiddenGems(@Query() query: HiddenGemsQueryDto) {
    return this.analytics.getHiddenGems(query.limit);
  }

  @Get('languages')
  @Header('Cache-Control', CACHE_HEADER)
  getLanguages() {
    return this.analytics.getLanguages();
  }
}
