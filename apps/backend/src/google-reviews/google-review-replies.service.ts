// Replies to Google reviews. The dashboard only records the request; n8n owns the
// Google credentials, posts it to Business Profile and reports SENT or FAILED.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { REPLY_MAX } from './dto/common';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import { GoogleReviewsService } from './google-reviews.service';
import type {
  GoogleReviewItem,
  GoogleReviewsViewer,
} from './google-reviews.types';

@Injectable()
export class GoogleReviewRepliesService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly scopeService: GoogleReviewsScopeService,
    private readonly reviewsService: GoogleReviewsService,
  ) {}

  async requestReply(
    viewer: GoogleReviewsViewer,
    id: number,
    text: string,
  ): Promise<GoogleReviewItem> {
    await this.scopeService.assertManage(viewer);
    const review = await this.prismaService.googleReview.findUnique({
      where: { id },
    });
    if (!review) throw new NotFoundException('GOOGLE_REVIEW_NOT_FOUND');
    await this.scopeService.assertStore(viewer, review.storeId);

    const reply = text.trim();
    if (reply.length === 0 || reply.length > REPLY_MAX) {
      throw new BadRequestException('GOOGLE_REVIEW_REPLY_INVALID');
    }
    const store = await this.prismaService.googleReviewStore.findUnique({
      where: { storeId: review.storeId },
    });
    if (!review.googleReviewId || !store?.gbpLocationId) {
      throw new BadRequestException('GOOGLE_REVIEW_REPLY_UNAVAILABLE');
    }

    const updated = await this.prismaService.googleReview.update({
      where: { id },
      data: {
        replyStatus: 'PENDING',
        replyRequestText: reply,
        replyRequestedBy: viewer.id,
        replyRequestedAt: new Date(),
        replyError: null,
      },
    });
    return this.reviewsService.mapReview(updated);
  }

  /** Withdraws a request that n8n has not posted yet (or clears a failed one). */
  async cancelReply(
    viewer: GoogleReviewsViewer,
    id: number,
  ): Promise<GoogleReviewItem> {
    await this.scopeService.assertManage(viewer);
    const review = await this.prismaService.googleReview.findUnique({
      where: { id },
    });
    if (!review) throw new NotFoundException('GOOGLE_REVIEW_NOT_FOUND');
    await this.scopeService.assertStore(viewer, review.storeId);
    if (review.replyStatus !== 'PENDING' && review.replyStatus !== 'FAILED') {
      throw new BadRequestException('GOOGLE_REVIEW_REPLY_NOT_CANCELLABLE');
    }

    const updated = await this.prismaService.googleReview.update({
      where: { id },
      data: {
        replyStatus: null,
        replyRequestText: null,
        replyRequestedBy: null,
        replyRequestedAt: null,
        replyError: null,
      },
    });
    return this.reviewsService.mapReview(updated);
  }
}
