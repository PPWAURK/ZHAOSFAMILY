import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import { GoogleReviewsService } from './google-reviews.service';
import { UserNamesService } from './user-names.service';

const STORES = [
  { storeId: 'ZHAO-001', restaurantId: 1 },
  { storeId: 'ZHAO-002', restaurantId: 2 },
  { storeId: 'ZHAO-003', restaurantId: 3 },
];

function createPrisma() {
  return {
    googleReviewStore: {
      findMany: jest.fn(({ where }: StoreQuery = {}) =>
        Promise.resolve(
          STORES.filter(
            (s) =>
              (!where?.restaurantId ||
                where.restaurantId.in.includes(s.restaurantId)) &&
              (!where?.storeId || where.storeId.in.includes(s.storeId)),
          ),
        ),
      ),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    legacyUserManagedRestaurant: {
      findMany: jest.fn().mockResolvedValue([{ restaurantId: 3 }]),
    },
    googleReview: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      update: jest.fn(({ data }) => Promise.resolve({ ...REVIEW, ...data })),
    },
    user: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

const REVIEW = {
  id: 10,
  reviewKey: 'ZHAO-001:r',
  storeId: 'ZHAO-001',
  storeName: 'Opéra',
  rating: 2,
  reviewCreatedAt: new Date('2026-11-02T10:00:00Z'),
  createdAtApprox: false,
  cycleLabel: null,
  reviewText: 'froid',
  hasReply: false,
  replyText: null,
  classification: ['SERVICE'],
  aiReason: null,
  status: null,
  managerNote: null,
  product: null,
  reviewerCategories: null,
  feedbackNote: null,
};

const storeManager = {
  id: 5,
  restaurantId: 1,
  permissions: ['reviews.view_store'],
};
const headOffice = { id: 1, restaurantId: 99, permissions: ['reviews.manage'] };

type StoreQuery = {
  where?: { restaurantId?: { in: number[] }; storeId?: { in: string[] } };
};

function setup() {
  const prisma = createPrisma();
  const scope = new GoogleReviewsScopeService(prisma as never);
  const service = new GoogleReviewsService(
    prisma as never,
    scope,
    new UserNamesService(prisma as never),
  );
  return { prisma, scope, service };
}

describe('GoogleReviewsScopeService', () => {
  it('gives store users their own and managed stores only', async () => {
    const { scope } = setup();
    await expect(scope.getAccess(storeManager)).resolves.toEqual({
      allStores: false,
      canManage: false,
      storeIds: ['ZHAO-001', 'ZHAO-003'],
    });
  });

  it('gives head office every store', async () => {
    const { scope } = setup();
    await expect(scope.getAccess(headOffice)).resolves.toEqual({
      allStores: true,
      canManage: true,
      storeIds: ['ZHAO-001', 'ZHAO-002', 'ZHAO-003'],
    });
  });

  it('refuses a store outside the scope', async () => {
    const { scope } = setup();
    await expect(
      scope.resolveStoreIds(storeManager, 'ZHAO-002'),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('GoogleReviewsService', () => {
  it('lists negative reviews of visible stores by default', async () => {
    const { prisma, service } = setup();
    await service.listReviews(storeManager, {
      status: 'NONE',
      category: 'SERVICE',
    });
    const [args] = prisma.googleReview.findMany.mock.calls[0] as [
      { where: object; skip: number; take: number },
    ];
    expect(args.where).toMatchObject({
      storeId: { in: ['ZHAO-001', 'ZHAO-003'] },
      rating: { lte: 3 },
      status: null,
      classification: { path: '$', array_contains: 'SERVICE' },
    });
    expect([args.skip, args.take]).toEqual([0, 50]);
  });

  it('lets a store manager handle a review of their store', async () => {
    const { prisma, service } = setup();
    prisma.googleReview.findUnique.mockResolvedValue(REVIEW);

    const out = await service.updateReview(storeManager, 10, {
      status: 'Traité',
      managerNote: 'rappelé le client',
    });

    expect(prisma.googleReview.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { status: 'Traité', managerNote: 'rappelé le client' },
    });
    expect(out.status).toBe('Traité');
  });

  it('keeps category corrections for head office', async () => {
    const { prisma, service } = setup();
    prisma.googleReview.findUnique.mockResolvedValue(REVIEW);
    await expect(
      service.updateReview(storeManager, 10, {
        reviewerCategories: ['QUALITE'],
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.googleReview.update).not.toHaveBeenCalled();
  });

  it('writes a correction back to the classification', async () => {
    const { prisma, service } = setup();
    prisma.googleReview.findUnique.mockResolvedValue(REVIEW);

    const out = await service.updateReview(headOffice, 10, {
      reviewerCategories: ['QUALITE', 'HYGIENE'],
      feedbackNote: 'plat froid',
    });

    const [update] = prisma.googleReview.update.mock.calls[0] as [
      { data: object },
    ];
    expect(update.data).toMatchObject({
      reviewerCategories: ['QUALITE', 'HYGIENE'],
      classification: ['QUALITE', 'HYGIENE'],
      catQualite: 1,
      catHygiene: 1,
      catService: 0,
      feedbackNote: 'plat froid',
    });
    expect(out.classification).toEqual(['QUALITE', 'HYGIENE']);
  });

  it('clears a correction without touching the classification', async () => {
    const { prisma, service } = setup();
    prisma.googleReview.findUnique.mockResolvedValue(REVIEW);
    await service.updateReview(headOffice, 10, { reviewerCategories: [] });
    expect(prisma.googleReview.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { reviewerCategories: Prisma.DbNull },
    });
  });

  it('reports a missing review', async () => {
    const { prisma, service } = setup();
    prisma.googleReview.findUnique.mockResolvedValue(null);
    await expect(service.updateReview(headOffice, 1, {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it('only lets head office change store settings, keeping required columns', async () => {
    const { prisma, service } = setup();
    await expect(
      service.updateStore(storeManager, 'ZHAO-001', {
        monthlyReviewTarget: 30,
      }),
    ).rejects.toThrow(ForbiddenException);

    prisma.googleReviewStore.findUnique.mockResolvedValue(STORES[0]);
    prisma.googleReviewStore.update.mockResolvedValue({
      ...STORES[0],
      storeName: 'Opéra',
      collectionMode: 'GBP_API',
      isActive: true,
      monthlyReviewTarget: 30,
      managerUserId: null,
      reviewerUserId: null,
      lastSyncAt: null,
    });
    await service.updateStore(headOffice, 'ZHAO-001', {
      monthlyReviewTarget: 30,
      storeName: null as never,
    });
    expect(prisma.googleReviewStore.update).toHaveBeenCalledWith({
      where: { storeId: 'ZHAO-001' },
      data: { monthlyReviewTarget: 30 },
    });
  });
});
