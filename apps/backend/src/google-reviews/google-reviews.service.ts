// Stores and reviews: the Lark "Stores" and "Review_Records" tables.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  type GoogleReview,
  type GoogleReviewStore,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ListReviewsQueryDto } from './dto/list-reviews-query.dto';
import type { UpdateReviewDto } from './dto/update-review.dto';
import type { UpdateStoreDto } from './dto/update-store.dto';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import { buildReviewWhere } from './google-reviews.filters';
import {
  NEGATIVE_RATING_MAX,
  classificationFromCorrection,
  normalizeCategories,
} from './google-reviews.rules';
import type {
  GoogleCollectionMode,
  GoogleReplyStatus,
  GoogleReviewHandlingStatus,
  GoogleReviewItem,
  GoogleReviewPage,
  GoogleReviewStoreItem,
  GoogleReviewsViewer,
  GoogleUserRef,
} from './google-reviews.types';
import { UserNamesService } from './user-names.service';

const DEFAULT_PAGE_SIZE = 50;

@Injectable()
export class GoogleReviewsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly scopeService: GoogleReviewsScopeService,
    private readonly userNames: UserNamesService,
  ) {}

  async listStores(
    viewer: GoogleReviewsViewer,
  ): Promise<GoogleReviewStoreItem[]> {
    const storeIds = await this.scopeService.resolveStoreIds(viewer);
    const stores = await this.prismaService.googleReviewStore.findMany({
      where: { storeId: { in: storeIds } },
      orderBy: { storeId: 'asc' },
    });
    const names = await this.userNames.lookup(
      stores.flatMap((s) => [s.managerUserId, s.reviewerUserId]),
    );
    return stores.map((s) => this.mapStore(s, names));
  }

  async updateStore(
    viewer: GoogleReviewsViewer,
    storeId: string,
    dto: UpdateStoreDto,
  ): Promise<GoogleReviewStoreItem> {
    await this.scopeService.assertManage(viewer);
    const existing = await this.prismaService.googleReviewStore.findUnique({
      where: { storeId },
    });
    if (!existing) throw new NotFoundException('GOOGLE_REVIEW_STORE_NOT_FOUND');

    // Required columns ignore null; nullable ones accept it to clear the value.
    const { storeName, collectionMode, isActive, ...nullable } = dto;
    let store: GoogleReviewStore;
    try {
      store = await this.prismaService.googleReviewStore.update({
        where: { storeId },
        data: {
          ...nullable,
          ...(storeName ? { storeName } : {}),
          ...(collectionMode ? { collectionMode } : {}),
          ...(typeof isActive === 'boolean' ? { isActive } : {}),
        },
      });
    } catch (error) {
      // Unknown restaurant, or one already linked to another store.
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        throw new BadRequestException('GOOGLE_REVIEW_STORE_LINK_INVALID');
      }
      throw error;
    }
    const names = await this.userNames.lookup([
      store.managerUserId,
      store.reviewerUserId,
    ]);
    return this.mapStore(store, names);
  }

  async listReviews(
    viewer: GoogleReviewsViewer,
    query: ListReviewsQueryDto,
  ): Promise<GoogleReviewPage> {
    const storeIds = await this.scopeService.resolveStoreIds(
      viewer,
      query.storeId,
    );
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where = buildReviewWhere(query, storeIds, NEGATIVE_RATING_MAX);

    const [rows, total] = await Promise.all([
      this.prismaService.googleReview.findMany({
        where,
        orderBy: [{ reviewCreatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prismaService.googleReview.count({ where }),
    ]);
    return { items: rows.map((r) => this.mapReview(r)), total, page, pageSize };
  }

  async updateReview(
    viewer: GoogleReviewsViewer,
    id: number,
    dto: UpdateReviewDto,
  ): Promise<GoogleReviewItem> {
    const review = await this.prismaService.googleReview.findUnique({
      where: { id },
    });
    if (!review) throw new NotFoundException('GOOGLE_REVIEW_NOT_FOUND');
    await this.scopeService.assertStore(viewer, review.storeId);

    const data: Prisma.GoogleReviewUpdateInput = {
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.managerNote !== undefined
        ? { managerNote: dto.managerNote }
        : {}),
      ...(dto.product !== undefined ? { product: dto.product } : {}),
    };

    if (
      dto.reviewerCategories !== undefined ||
      dto.feedbackNote !== undefined
    ) {
      await this.scopeService.assertManage(viewer);
      if (dto.feedbackNote !== undefined) data.feedbackNote = dto.feedbackNote;
      if (dto.reviewerCategories !== undefined) {
        const categories = normalizeCategories(dto.reviewerCategories);
        data.reviewerCategories = categories.length
          ? categories
          : Prisma.DbNull;
        if (categories.length)
          Object.assign(data, classificationFromCorrection(categories));
      }
    }

    const updated = await this.prismaService.googleReview.update({
      where: { id },
      data,
    });
    return this.mapReview(updated);
  }

  private mapStore(
    s: GoogleReviewStore,
    names: Map<number, GoogleUserRef>,
  ): GoogleReviewStoreItem {
    return {
      storeId: s.storeId,
      storeName: s.storeName,
      restaurantId: s.restaurantId,
      region: s.region,
      googleMapsUrl: s.googleMapsUrl,
      gbpLocationId: s.gbpLocationId,
      placeId: s.placeId,
      collectionMode: s.collectionMode as GoogleCollectionMode,
      isActive: s.isActive,
      monthlyReviewTarget: s.monthlyReviewTarget,
      manager: s.managerUserId ? (names.get(s.managerUserId) ?? null) : null,
      reviewer: s.reviewerUserId ? (names.get(s.reviewerUserId) ?? null) : null,
      lastSyncAt: s.lastSyncAt?.toISOString() ?? null,
      lastSyncStatus: s.lastSyncStatus,
    };
  }

  mapReview(r: GoogleReview): GoogleReviewItem {
    return {
      id: r.id,
      reviewKey: r.reviewKey,
      storeId: r.storeId,
      storeName: r.storeName,
      rating: r.rating,
      reviewCreatedAt: r.reviewCreatedAt?.toISOString() ?? null,
      createdAtApprox: r.createdAtApprox,
      cycleLabel: r.cycleLabel,
      reviewText: r.reviewText,
      hasReply: r.hasReply,
      replyText: r.replyText,
      classification: normalizeCategories(r.classification),
      aiReason: r.aiReason,
      status: r.status as GoogleReviewHandlingStatus | null,
      managerNote: r.managerNote,
      product: r.product,
      reviewerCategories: normalizeCategories(r.reviewerCategories),
      feedbackNote: r.feedbackNote,
      replyStatus: r.replyStatus as GoogleReplyStatus | null,
      replyRequestText: r.replyRequestText,
      replyRequestedAt: r.replyRequestedAt?.toISOString() ?? null,
      replyError: r.replyError,
    };
  }
}
