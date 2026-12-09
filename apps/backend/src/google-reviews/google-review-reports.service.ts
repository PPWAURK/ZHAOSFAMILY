// AI_Reports (approval).
import { Injectable, NotFoundException } from '@nestjs/common';
import type { GoogleAiReport } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ListReportsQueryDto, ReviewReportDto } from './dto/reports.dto';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import type {
  GoogleAiReportDetail,
  GoogleAiReportStatus,
  GoogleAiReportSummary,
  GoogleReviewsViewer,
  GoogleUserRef,
} from './google-reviews.types';
import { UserNamesService } from './user-names.service';

@Injectable()
export class GoogleReviewReportsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly scopeService: GoogleReviewsScopeService,
    private readonly userNames: UserNamesService,
  ) {}

  async listReports(
    viewer: GoogleReviewsViewer,
    query: ListReportsQueryDto,
  ): Promise<GoogleAiReportSummary[]> {
    const storeIds = await this.scopeService.resolveStoreIds(
      viewer,
      query.storeId,
    );
    const rows = await this.prismaService.googleAiReport.findMany({
      where: {
        storeId: { in: storeIds },
        ...(query.month ? { month: query.month } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: [{ month: 'desc' }, { storeId: 'asc' }],
      take: 500,
    });
    const names = await this.userNames.lookup(
      rows.map((r) => r.reviewedByUserId),
    );
    return rows.map((r) => this.mapSummary(r, names));
  }

  async getReport(
    viewer: GoogleReviewsViewer,
    id: number,
  ): Promise<GoogleAiReportDetail> {
    const row = await this.findReport(id);
    await this.scopeService.assertStore(viewer, row.storeId);
    return this.mapDetail(
      row,
      await this.userNames.lookup([row.reviewedByUserId]),
    );
  }

  /** Head-office review: REVIEW → APPROVED / REJECTED (or back to REVIEW). */
  async reviewReport(
    viewer: GoogleReviewsViewer,
    id: number,
    dto: ReviewReportDto,
  ): Promise<GoogleAiReportDetail> {
    await this.scopeService.assertManage(viewer);
    await this.findReport(id);
    const decided = dto.status === 'APPROVED' || dto.status === 'REJECTED';
    const row = await this.prismaService.googleAiReport.update({
      where: { id },
      data: {
        status: dto.status,
        reviewedByUserId: decided ? viewer.id : null,
        reviewedAt: decided ? new Date() : null,
      },
    });
    return this.mapDetail(
      row,
      await this.userNames.lookup([row.reviewedByUserId]),
    );
  }

  private async findReport(id: number): Promise<GoogleAiReport> {
    const row = await this.prismaService.googleAiReport.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('GOOGLE_AI_REPORT_NOT_FOUND');
    return row;
  }

  private mapSummary(
    r: GoogleAiReport,
    names: Map<number, GoogleUserRef>,
  ): GoogleAiReportSummary {
    return {
      id: r.id,
      reportKey: r.reportKey,
      storeId: r.storeId,
      storeName: r.storeName,
      month: r.month,
      cycleLabel: r.cycleLabel,
      confidence: r.confidence,
      status: r.status as GoogleAiReportStatus,
      reviewedBy: r.reviewedByUserId
        ? (names.get(r.reviewedByUserId) ?? null)
        : null,
      reviewedAt: r.reviewedAt?.toISOString() ?? null,
      updatedAt: r.updatedAt.toISOString(),
    };
  }

  private mapDetail(
    r: GoogleAiReport,
    names: Map<number, GoogleUserRef>,
  ): GoogleAiReportDetail {
    return {
      ...this.mapSummary(r, names),
      recap: r.recap,
      negativeReviews: r.negativeReviews,
      summary: r.summary,
      positiveTopics: r.positiveTopics,
      negativeTopics: r.negativeTopics,
      verifiedFacts: r.verifiedFacts,
      hypotheses: r.hypotheses,
      evidenceRefs: r.evidenceRefs,
      recommendations: r.recommendations,
    };
  }
}
