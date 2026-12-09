import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { GoogleReviewRepliesService } from './google-review-replies.service';
import type { GoogleReviewsViewer } from './google-reviews.types';

const VIEWER: GoogleReviewsViewer = {
  id: 7,
  restaurantId: 1,
  permissions: ['reviews.manage'],
};

const REVIEW = {
  id: 10,
  storeId: 'ZHAO-001',
  googleReviewId: 'AbC123',
  replyStatus: null as string | null,
};

function build(
  overrides: { review?: object | null; store?: object | null } = {},
) {
  const prisma = {
    googleReview: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          overrides.review === undefined ? REVIEW : overrides.review,
        ),
      update: jest.fn(({ data }: { data: object }) =>
        Promise.resolve({ ...REVIEW, ...data }),
      ),
    },
    googleReviewStore: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          overrides.store === undefined
            ? { storeId: 'ZHAO-001', gbpLocationId: 'accounts/1/locations/2' }
            : overrides.store,
        ),
    },
  };
  const scope = {
    assertManage: jest.fn().mockResolvedValue(undefined),
    assertStore: jest.fn().mockResolvedValue(undefined),
  };
  const reviews = { mapReview: jest.fn((row: object) => row) };
  const service = new GoogleReviewRepliesService(
    prisma as never,
    scope as never,
    reviews as never,
  );
  return { service, prisma, scope };
}

describe('GoogleReviewRepliesService.requestReply', () => {
  it('stores a trimmed PENDING request with the requester', async () => {
    const { service, prisma } = build();

    await service.requestReply(VIEWER, 10, '  Merci pour votre retour.  ');

    expect(prisma.googleReview.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: expect.objectContaining({
        replyStatus: 'PENDING',
        replyRequestText: 'Merci pour votre retour.',
        replyRequestedBy: 7,
        replyError: null,
      }) as unknown,
    });
  });

  it('requires the manage permission', async () => {
    const { service, scope, prisma } = build();
    scope.assertManage.mockRejectedValue(new ForbiddenException());

    await expect(service.requestReply(VIEWER, 10, 'Merci')).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.googleReview.update).not.toHaveBeenCalled();
  });

  it('checks the review belongs to a store the viewer can access', async () => {
    const { service, scope } = build();
    scope.assertStore.mockRejectedValue(new ForbiddenException());

    await expect(service.requestReply(VIEWER, 10, 'Merci')).rejects.toThrow(
      ForbiddenException,
    );
    expect(scope.assertStore).toHaveBeenCalledWith(VIEWER, 'ZHAO-001');
  });

  it('throws when the review does not exist', async () => {
    const { service } = build({ review: null });
    await expect(service.requestReply(VIEWER, 10, 'Merci')).rejects.toThrow(
      NotFoundException,
    );
  });

  it.each([['   '], ['x'.repeat(4097)]])(
    'rejects empty or oversized text',
    async (text) => {
      const { service, prisma } = build();
      await expect(service.requestReply(VIEWER, 10, text)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.googleReview.update).not.toHaveBeenCalled();
    },
  );

  it('rejects when Google cannot be addressed (no review id or location)', async () => {
    const noReviewId = build({ review: { ...REVIEW, googleReviewId: null } });
    await expect(
      noReviewId.service.requestReply(VIEWER, 10, 'Merci'),
    ).rejects.toThrow('GOOGLE_REVIEW_REPLY_UNAVAILABLE');

    const noLocation = build({
      store: { storeId: 'ZHAO-001', gbpLocationId: null },
    });
    await expect(
      noLocation.service.requestReply(VIEWER, 10, 'Merci'),
    ).rejects.toThrow('GOOGLE_REVIEW_REPLY_UNAVAILABLE');
  });
});

describe('GoogleReviewRepliesService.cancelReply', () => {
  it.each([['PENDING'], ['FAILED']])('clears a %s request', async (status) => {
    const { service, prisma } = build({
      review: { ...REVIEW, replyStatus: status },
    });

    await service.cancelReply(VIEWER, 10);

    expect(prisma.googleReview.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: expect.objectContaining({
        replyStatus: null,
        replyRequestText: null,
      }) as unknown,
    });
  });

  it.each([[null], ['SENT']])(
    'refuses to cancel when the status is %s',
    async (status) => {
      const { service } = build({ review: { ...REVIEW, replyStatus: status } });
      await expect(service.cancelReply(VIEWER, 10)).rejects.toThrow(
        'GOOGLE_REVIEW_REPLY_NOT_CANCELLABLE',
      );
    },
  );
});
