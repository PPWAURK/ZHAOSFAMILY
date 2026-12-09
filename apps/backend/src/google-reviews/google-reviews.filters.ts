import type { Prisma } from '@prisma/client';
import type { ReviewFilterQueryDto } from './dto/review-filter-query.dto';
import { parisDayRange } from './google-reviews.rules';

/**
 * Prisma filter for the review list and the insights charts, so a chart always
 * describes exactly the reviews the list shows.
 */
export function buildReviewWhere(
  query: ReviewFilterQueryDto,
  storeIds: string[],
  defaultMaxRating?: number,
): Prisma.GoogleReviewWhereInput {
  const maxRating = query.maxRating ?? defaultMaxRating;
  return {
    storeId: { in: storeIds },
    ...(maxRating === undefined ? {} : { rating: { lte: maxRating } }),
    reviewCreatedAt: parisDayRange(query.from, query.to),
    ...(query.status
      ? { status: query.status === 'NONE' ? null : query.status }
      : {}),
    ...(query.category
      ? { classification: { path: '$', array_contains: query.category } }
      : {}),
    ...(query.search ? { reviewText: { contains: query.search } } : {}),
  };
}
