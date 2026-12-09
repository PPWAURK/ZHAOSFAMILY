import { ForbiddenException } from '@nestjs/common';
import { GoogleReviewReportsService } from './google-review-reports.service';
import { GoogleReviewResultsService } from './google-review-results.service';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import { UserNamesService } from './user-names.service';

const REPORT = {
  id: 3,
  reportKey: 'ZHAO-001:2026-11',
  storeId: 'ZHAO-001',
  storeName: 'Opéra',
  month: '2026-11',
  cycleLabel: null,
  confidence: 'HIGH',
  status: 'REVIEW',
  reviewedByUserId: null,
  reviewedAt: null,
  updatedAt: new Date('2026-12-01T00:00:00Z'),
};
const SCORECARD = {
  id: 4,
  storeId: 'ZHAO-002',
  googleScore: 2,
  caseCount: null,
};

type StoreQuery = {
  where?: { restaurantId?: { in: number[] }; storeId?: { in: string[] } };
};

function setup() {
  const prisma = {
    googleReviewStore: {
      findMany: jest.fn(({ where }: StoreQuery = {}) =>
        Promise.resolve(
          [
            { storeId: 'ZHAO-001', restaurantId: 1 },
            { storeId: 'ZHAO-002', restaurantId: 2 },
          ].filter(
            (s) =>
              !where?.restaurantId ||
              where.restaurantId.in.includes(s.restaurantId),
          ),
        ),
      ),
    },
    legacyUserManagedRestaurant: { findMany: jest.fn().mockResolvedValue([]) },
    googleAiReport: {
      findUnique: jest.fn().mockResolvedValue(REPORT),
      update: jest.fn(({ data }) => Promise.resolve({ ...REPORT, ...data })),
    },
    googleStoreScorecard: {
      findUnique: jest.fn().mockResolvedValue(SCORECARD),
      update: jest.fn(({ data }) => Promise.resolve({ ...SCORECARD, ...data })),
    },
    googleStoreEvent: {
      create: jest.fn(({ data }) => Promise.resolve({ id: 1, ...data })),
    },
    user: { findMany: jest.fn().mockResolvedValue([{ id: 1, name: 'HQ' }]) },
  };
  const scope = new GoogleReviewsScopeService(prisma as never);
  const names = new UserNamesService(prisma as never);
  return {
    prisma,
    reports: new GoogleReviewReportsService(prisma as never, scope, names),
    results: new GoogleReviewResultsService(prisma as never, scope),
  };
}

const headOffice = { id: 1, restaurantId: 99, permissions: ['reviews.manage'] };
const storeManager = {
  id: 5,
  restaurantId: 1,
  permissions: ['reviews.view_store'],
};

describe('AI report approval', () => {
  it('records who approved and when', async () => {
    const { prisma, reports } = setup();
    const out = await reports.reviewReport(headOffice, 3, {
      status: 'APPROVED',
    });
    expect(prisma.googleAiReport.update).toHaveBeenCalledWith({
      where: { id: 3 },
      data: {
        status: 'APPROVED',
        reviewedByUserId: 1,
        reviewedAt: expect.any(Date) as unknown,
      },
    });
    expect(out.reviewedBy).toEqual({ id: 1, name: 'HQ' });
  });

  it('clears the reviewer when sent back to review', async () => {
    const { prisma, reports } = setup();
    await reports.reviewReport(headOffice, 3, { status: 'REVIEW' });
    expect(prisma.googleAiReport.update).toHaveBeenCalledWith({
      where: { id: 3 },
      data: { status: 'REVIEW', reviewedByUserId: null, reviewedAt: null },
    });
  });

  it('is head office only', async () => {
    const { reports } = setup();
    await expect(
      reports.reviewReport(storeManager, 3, { status: 'APPROVED' }),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('scorecards', () => {
  it('recomputes the case and total score after a case count change', async () => {
    const { results } = setup();
    const out = await results.updateScorecard(headOffice, 4, { caseCount: 4 });
    expect(out).toEqual(
      expect.objectContaining({ caseCount: 4, caseScore: 2, totalScore: 4 }),
    );
    await expect(
      results.updateScorecard(storeManager, 4, { caseCount: 1 }),
    ).rejects.toThrow(ForbiddenException);
  });
});
