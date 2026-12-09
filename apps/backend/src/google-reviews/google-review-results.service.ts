// Computed results: Review_Daily, Snapshots, Monthly_Metrics, Store_Scorecard.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  GoogleReviewMonthlyMetric,
  GoogleReviewSnapshot,
  GoogleStoreScorecard,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateSnapshotDto } from './dto/create-snapshot.dto';
import type { DateRangeQueryDto } from './dto/date-range-query.dto';
import type {
  UpdateMetricDto,
  UpdateScorecardDto,
} from './dto/update-results.dto';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import {
  NEGATIVE_RATING_MAX,
  caseScore,
  normalizeCategories,
  parisToday,
  totalScore,
} from './google-reviews.rules';
import {
  GOOGLE_REVIEW_CATEGORIES,
  type GoogleCategoryTally,
  type GoogleMonthlyMetricItem,
  type GoogleReviewCategory,
  type GoogleReviewDailyItem,
  type GoogleReviewSnapshotItem,
  type GoogleReviewsOverview,
  type GoogleReviewsViewer,
  type GoogleScorecardItem,
  type GoogleSnapshotStatus,
} from './google-reviews.types';

const DEFAULT_DAILY_DAYS = 90;
const DAY_MS = 86_400_000;
const isoDate = (d: Date | null): string | null =>
  d?.toISOString().slice(0, 10) ?? null;

@Injectable()
export class GoogleReviewResultsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly scopeService: GoogleReviewsScopeService,
  ) {}

  async getOverview(
    viewer: GoogleReviewsViewer,
    month?: string,
  ): Promise<GoogleReviewsOverview> {
    const storeIds = await this.scopeService.resolveStoreIds(viewer);
    const monthRows = await this.prismaService.googleStoreScorecard.findMany({
      where: { storeId: { in: storeIds } },
      select: { month: true },
      distinct: ['month'],
      orderBy: { month: 'desc' },
    });
    const months = monthRows.map((m) => m.month);
    const selected = month ?? months[0] ?? parisToday().slice(0, 7);

    const [scorecards, metrics, categories] = await Promise.all([
      this.listScorecards(viewer, selected),
      this.listMetrics(viewer, selected),
      this.tallyCategories(storeIds, selected),
    ]);
    return { month: selected, months, scorecards, metrics, categories };
  }

  async listScorecards(
    viewer: GoogleReviewsViewer,
    month?: string,
  ): Promise<GoogleScorecardItem[]> {
    const storeIds = await this.scopeService.resolveStoreIds(viewer);
    const rows = await this.prismaService.googleStoreScorecard.findMany({
      where: { storeId: { in: storeIds }, ...(month ? { month } : {}) },
      orderBy: [{ month: 'desc' }, { storeId: 'asc' }],
    });
    return rows.map((r) => this.mapScorecard(r));
  }

  async updateScorecard(
    viewer: GoogleReviewsViewer,
    id: number,
    dto: UpdateScorecardDto,
  ): Promise<GoogleScorecardItem> {
    const row = await this.prismaService.googleStoreScorecard.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('GOOGLE_SCORECARD_NOT_FOUND');
    await this.scopeService.assertStore(viewer, row.storeId);
    const updated = await this.prismaService.googleStoreScorecard.update({
      where: { id },
      data: dto,
    });
    return this.mapScorecard(updated);
  }

  async listMetrics(
    viewer: GoogleReviewsViewer,
    month?: string,
  ): Promise<GoogleMonthlyMetricItem[]> {
    const storeIds = await this.scopeService.resolveStoreIds(viewer);
    const [rows, names] = await Promise.all([
      this.prismaService.googleReviewMonthlyMetric.findMany({
        where: { storeId: { in: storeIds }, ...(month ? { month } : {}) },
        orderBy: [{ month: 'desc' }, { storeId: 'asc' }],
      }),
      this.storeNames(),
    ]);
    return rows.map((r) => this.mapMetric(r, names));
  }

  async updateMetric(
    viewer: GoogleReviewsViewer,
    id: number,
    dto: UpdateMetricDto,
  ): Promise<GoogleMonthlyMetricItem> {
    await this.scopeService.assertManage(viewer);
    const row = await this.prismaService.googleReviewMonthlyMetric.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('GOOGLE_METRIC_NOT_FOUND');
    const updated = await this.prismaService.googleReviewMonthlyMetric.update({
      where: { id },
      data: { anomalyNote: dto.anomalyNote },
    });
    return this.mapMetric(updated, await this.storeNames());
  }

  async listDaily(
    viewer: GoogleReviewsViewer,
    query: DateRangeQueryDto,
  ): Promise<GoogleReviewDailyItem[]> {
    const storeIds = await this.scopeService.resolveStoreIds(
      viewer,
      query.storeId,
    );
    const from =
      query.from ?? isoDate(new Date(Date.now() - DEFAULT_DAILY_DAYS * DAY_MS));
    const rows = await this.prismaService.googleReviewDaily.findMany({
      where: {
        storeId: { in: storeIds },
        reviewDate: {
          gte: new Date(`${from}T00:00:00Z`),
          ...(query.to ? { lte: new Date(`${query.to}T00:00:00Z`) } : {}),
        },
      },
      orderBy: [{ reviewDate: 'asc' }, { storeId: 'asc' }],
    });
    return rows.map((r) => ({
      storeId: r.storeId,
      date: isoDate(r.reviewDate) as string,
      totalCount: r.totalCount,
      negativeCount: r.negativeCount,
    }));
  }

  async listSnapshots(
    viewer: GoogleReviewsViewer,
    storeId?: string,
  ): Promise<GoogleReviewSnapshotItem[]> {
    const storeIds = await this.scopeService.resolveStoreIds(viewer, storeId);
    const rows = await this.prismaService.googleReviewSnapshot.findMany({
      where: { storeId: { in: storeIds } },
      orderBy: [{ observedDate: 'desc' }, { storeId: 'asc' }],
      take: 3000,
    });
    return rows.map((r) => this.mapSnapshot(r));
  }

  /** Manual capture, as the store form in Lark did; same key as the pipeline. */
  async createSnapshot(
    viewer: GoogleReviewsViewer & { name: string },
    dto: CreateSnapshotDto,
  ): Promise<GoogleReviewSnapshotItem> {
    await this.scopeService.assertStore(viewer, dto.storeId);
    if (dto.observedDate > parisToday()) {
      throw new BadRequestException('SNAPSHOT_DATE_IN_FUTURE');
    }
    const snapshotKey = `${dto.storeId}:${dto.observedDate}`;
    const data = {
      storeId: dto.storeId,
      observedDate: new Date(`${dto.observedDate}T00:00:00Z`),
      reviewTotal: dto.reviewTotal,
      averageRating: dto.averageRating ?? null,
      evidenceUrl: dto.evidenceUrl ?? null,
      source: 'MANUAL',
      capturedBy: viewer.name,
      captureStatus: 'NEED_REVIEW',
    };
    const row = await this.prismaService.googleReviewSnapshot.upsert({
      where: { snapshotKey },
      create: { snapshotKey, ...data },
      update: data,
    });
    return this.mapSnapshot(row);
  }

  private async tallyCategories(
    storeIds: string[],
    month: string,
  ): Promise<GoogleCategoryTally[]> {
    const reports = await this.prismaService.googleStoreScorecard.findMany({
      where: { storeId: { in: storeIds }, month },
      select: { cycleLabel: true },
      take: 1,
    });
    const cycleLabel = reports[0]?.cycleLabel;
    if (!cycleLabel) return [];
    const reviews = await this.prismaService.googleReview.findMany({
      where: {
        storeId: { in: storeIds },
        rating: { lte: NEGATIVE_RATING_MAX },
        cycleLabel,
      },
      select: { storeId: true, classification: true },
    });
    const empty = (): Record<GoogleReviewCategory, number> =>
      Object.fromEntries(GOOGLE_REVIEW_CATEGORIES.map((c) => [c, 0])) as Record<
        GoogleReviewCategory,
        number
      >;
    const byStore = new Map<string, GoogleCategoryTally>();
    for (const review of reviews) {
      const tally = byStore.get(review.storeId) ?? {
        storeId: review.storeId,
        total: 0,
        byCategory: empty(),
      };
      const categories = normalizeCategories(review.classification);
      if (categories.length === 0) continue;
      tally.total += 1;
      for (const c of categories) tally.byCategory[c] += 1;
      byStore.set(review.storeId, tally);
    }
    return [...byStore.values()].sort((a, b) =>
      a.storeId.localeCompare(b.storeId),
    );
  }

  private async storeNames(): Promise<Map<string, string>> {
    const stores = await this.prismaService.googleReviewStore.findMany({
      select: { storeId: true, storeName: true },
    });
    return new Map(stores.map((s) => [s.storeId, s.storeName]));
  }

  private mapScorecard(r: GoogleStoreScorecard): GoogleScorecardItem {
    return {
      id: r.id,
      storeId: r.storeId,
      storeName: r.storeName ?? r.storeId,
      month: r.month,
      cycleLabel: r.cycleLabel,
      reviewTarget: r.reviewTarget,
      newReviews: r.newReviews,
      negativeCount: r.negativeCount,
      completionRate: r.completionRate,
      negativeRate: r.negativeRate,
      reviewPenalty: r.reviewPenalty,
      targetBonus: r.targetBonus,
      googleScore: r.googleScore,
      caseCount: r.caseCount,
      caseScore: caseScore(r.caseCount),
      totalScore: totalScore(r.googleScore, r.caseCount),
      scoreNote: r.scoreNote,
    };
  }

  private mapMetric(
    r: GoogleReviewMonthlyMetric,
    names: Map<string, string>,
  ): GoogleMonthlyMetricItem {
    return {
      id: r.id,
      storeId: r.storeId,
      storeName: names.get(r.storeId) ?? r.storeId,
      month: r.month,
      startTotal: r.startTotal,
      endTotal: r.endTotal,
      netGrowth: r.netGrowth,
      newReviewsByDate: r.newReviewsByDate,
      growthRate: r.growthRate,
      avgRatingEnd: r.avgRatingEnd,
      ratingDelta: r.ratingDelta,
      dataQuality: r.dataQuality,
      anomalyNote: r.anomalyNote,
      startSnapshotDate: isoDate(r.startSnapshotDate),
      endSnapshotDate: isoDate(r.endSnapshotDate),
    };
  }

  private mapSnapshot(r: GoogleReviewSnapshot): GoogleReviewSnapshotItem {
    return {
      id: r.id,
      storeId: r.storeId,
      observedDate: isoDate(r.observedDate) as string,
      reviewTotal: r.reviewTotal,
      averageRating: r.averageRating,
      source: r.source,
      capturedBy: r.capturedBy,
      evidenceUrl: r.evidenceUrl,
      captureStatus: r.captureStatus as GoogleSnapshotStatus | null,
    };
  }
}
