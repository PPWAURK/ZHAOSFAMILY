import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ReviewFilterQueryDto } from './dto/review-filter-query.dto';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import { buildInsights } from './google-reviews.insights';
import { buildReviewWhere } from './google-reviews.filters';
import { parisToday } from './google-reviews.rules';
import type {
  GoogleReviewsInsights,
  GoogleReviewsViewer,
} from './google-reviews.types';

const DEFAULT_WINDOW_DAYS = 365;
const DAY_MS = 86_400_000;

@Injectable()
export class GoogleReviewInsightsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly scopeService: GoogleReviewsScopeService,
  ) {}

  async getInsights(
    viewer: GoogleReviewsViewer,
    query: ReviewFilterQueryDto,
  ): Promise<GoogleReviewsInsights> {
    const storeIds = await this.scopeService.resolveStoreIds(
      viewer,
      query.storeId,
    );
    const to = query.to ?? parisToday();
    const from =
      query.from ?? parisToday(Date.now() - DEFAULT_WINDOW_DAYS * DAY_MS);
    const rows = await this.prismaService.googleReview.findMany({
      where: buildReviewWhere({ ...query, from, to }, storeIds),
      select: {
        storeId: true,
        rating: true,
        reviewCreatedAt: true,
        hasReply: true,
        status: true,
        catService: true,
        catAmbiance: true,
        catQualite: true,
        catHygiene: true,
        catSecuriteAlimentaire: true,
        catIndisponible: true,
      },
    });
    return { from, to, ...buildInsights(rows) };
  }
}
