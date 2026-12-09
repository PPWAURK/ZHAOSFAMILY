import { ForbiddenException, Injectable } from '@nestjs/common';
import { GOOGLE_REVIEW_PERMISSIONS } from '../auth/permissions';
import { PrismaService } from '../prisma/prisma.service';
import type {
  GoogleReviewsAccess,
  GoogleReviewsViewer,
} from './google-reviews.types';

/**
 * Which stores a viewer may see. reviews.view / reviews.manage see all stores;
 * reviews.view_store sees the stores linked to their restaurant and to the
 * restaurants they manage.
 */
@Injectable()
export class GoogleReviewsScopeService {
  constructor(private readonly prismaService: PrismaService) {}

  async getAccess(viewer: GoogleReviewsViewer): Promise<GoogleReviewsAccess> {
    const canManage = viewer.permissions.includes(
      GOOGLE_REVIEW_PERMISSIONS.manage,
    );
    const allStores =
      canManage || viewer.permissions.includes(GOOGLE_REVIEW_PERMISSIONS.view);

    if (allStores) {
      const stores = await this.prismaService.googleReviewStore.findMany({
        select: { storeId: true },
        orderBy: { storeId: 'asc' },
      });
      return { allStores, canManage, storeIds: stores.map((s) => s.storeId) };
    }

    if (!viewer.permissions.includes(GOOGLE_REVIEW_PERMISSIONS.viewStore)) {
      return { allStores: false, canManage: false, storeIds: [] };
    }

    const managed =
      await this.prismaService.legacyUserManagedRestaurant.findMany({
        where: { userId: viewer.id },
        select: { restaurantId: true },
      });
    const restaurantIds = [
      viewer.restaurantId,
      ...managed.map((m) => m.restaurantId),
    ];
    const stores = await this.prismaService.googleReviewStore.findMany({
      where: { restaurantId: { in: restaurantIds } },
      select: { storeId: true },
      orderBy: { storeId: 'asc' },
    });
    return {
      allStores: false,
      canManage: false,
      storeIds: stores.map((s) => s.storeId),
    };
  }

  /** Store ids to filter on: the requested one (checked) or every visible one. */
  async resolveStoreIds(
    viewer: GoogleReviewsViewer,
    requested?: string,
  ): Promise<string[]> {
    const access = await this.getAccess(viewer);
    if (!requested) return access.storeIds;
    if (!access.storeIds.includes(requested)) {
      throw new ForbiddenException('GOOGLE_REVIEW_STORE_FORBIDDEN');
    }
    return [requested];
  }

  async assertStore(
    viewer: GoogleReviewsViewer,
    storeId: string,
  ): Promise<GoogleReviewsAccess> {
    const access = await this.getAccess(viewer);
    if (!access.storeIds.includes(storeId)) {
      throw new ForbiddenException('GOOGLE_REVIEW_STORE_FORBIDDEN');
    }
    return access;
  }

  assertManage(viewer: GoogleReviewsViewer): Promise<void> {
    if (!viewer.permissions.includes(GOOGLE_REVIEW_PERMISSIONS.manage)) {
      return Promise.reject(
        new ForbiddenException('GOOGLE_REVIEW_MANAGE_REQUIRED'),
      );
    }
    return Promise.resolve();
  }
}
