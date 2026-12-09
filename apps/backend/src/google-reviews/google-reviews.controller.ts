import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { parseBearerToken } from '../auth/auth-token.utils';
import { PermissionGuard } from '../auth/guards/permission.guard';
import {
  GOOGLE_REVIEW_PERMISSIONS,
  RequireAnyPermissions,
} from '../auth/permissions';
import { CreateSnapshotDto } from './dto/create-snapshot.dto';
import { DateRangeQueryDto, StoreQueryDto } from './dto/date-range-query.dto';
import { ListReviewsQueryDto } from './dto/list-reviews-query.dto';
import { MonthQueryDto } from './dto/month-query.dto';
import { ListReportsQueryDto, ReviewReportDto } from './dto/reports.dto';
import { UpdateMetricDto, UpdateScorecardDto } from './dto/update-results.dto';
import { ReviewFilterQueryDto } from './dto/review-filter-query.dto';
import { ReplyReviewDto } from './dto/reply-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { UpdateStoreDto } from './dto/update-store.dto';
import { GoogleReviewRepliesService } from './google-review-replies.service';
import { GoogleReviewReportsService } from './google-review-reports.service';
import { GoogleReviewInsightsService } from './google-review-insights.service';
import { GoogleReviewResultsService } from './google-review-results.service';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import { GoogleReviewsService } from './google-reviews.service';
import type {
  GoogleAiReportDetail,
  GoogleAiReportSummary,
  GoogleMonthlyMetricItem,
  GoogleReviewDailyItem,
  GoogleReviewItem,
  GoogleReviewPage,
  GoogleReviewSnapshotItem,
  GoogleReviewsInsights,
  GoogleReviewStoreItem,
  GoogleReviewsAccess,
  GoogleReviewsOverview,
  GoogleReviewsViewer,
  GoogleScorecardItem,
} from './google-reviews.types';

type Viewer = GoogleReviewsViewer & { name: string };

@Controller('google-reviews')
@UseGuards(PermissionGuard)
@RequireAnyPermissions(
  GOOGLE_REVIEW_PERMISSIONS.view,
  GOOGLE_REVIEW_PERMISSIONS.viewStore,
  GOOGLE_REVIEW_PERMISSIONS.manage,
)
export class GoogleReviewsController {
  constructor(
    private readonly authService: AuthService,
    private readonly scopeService: GoogleReviewsScopeService,
    private readonly reviewsService: GoogleReviewsService,
    private readonly resultsService: GoogleReviewResultsService,
    private readonly insightsService: GoogleReviewInsightsService,
    private readonly reportsService: GoogleReviewReportsService,
    private readonly repliesService: GoogleReviewRepliesService,
  ) {}

  @Get('access')
  async getAccess(
    @Headers('authorization') auth?: string,
  ): Promise<GoogleReviewsAccess> {
    return this.scopeService.getAccess(await this.viewer(auth));
  }

  @Get('stores')
  async listStores(
    @Headers('authorization') auth?: string,
  ): Promise<GoogleReviewStoreItem[]> {
    return this.reviewsService.listStores(await this.viewer(auth));
  }

  @Patch('stores/:storeId')
  async updateStore(
    @Headers('authorization') auth: string | undefined,
    @Param('storeId') storeId: string,
    @Body() dto: UpdateStoreDto,
  ): Promise<GoogleReviewStoreItem> {
    return this.reviewsService.updateStore(
      await this.viewer(auth),
      storeId,
      dto,
    );
  }

  @Get('overview')
  async getOverview(
    @Headers('authorization') auth: string | undefined,
    @Query() query: MonthQueryDto,
  ): Promise<GoogleReviewsOverview> {
    return this.resultsService.getOverview(
      await this.viewer(auth),
      query.month,
    );
  }

  @Get('reviews')
  async listReviews(
    @Headers('authorization') auth: string | undefined,
    @Query() query: ListReviewsQueryDto,
  ): Promise<GoogleReviewPage> {
    return this.reviewsService.listReviews(await this.viewer(auth), query);
  }

  @Patch('reviews/:id')
  async updateReview(
    @Headers('authorization') auth: string | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReviewDto,
  ): Promise<GoogleReviewItem> {
    return this.reviewsService.updateReview(await this.viewer(auth), id, dto);
  }

  @Post('reviews/:id/reply')
  async replyToReview(
    @Headers('authorization') auth: string | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplyReviewDto,
  ): Promise<GoogleReviewItem> {
    return this.repliesService.requestReply(
      await this.viewer(auth),
      id,
      dto.text,
    );
  }

  @Delete('reviews/:id/reply')
  async cancelReply(
    @Headers('authorization') auth: string | undefined,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GoogleReviewItem> {
    return this.repliesService.cancelReply(await this.viewer(auth), id);
  }

  @Get('daily')
  async listDaily(
    @Headers('authorization') auth: string | undefined,
    @Query() query: DateRangeQueryDto,
  ): Promise<GoogleReviewDailyItem[]> {
    return this.resultsService.listDaily(await this.viewer(auth), query);
  }

  @Get('insights')
  async getInsights(
    @Headers('authorization') auth: string | undefined,
    @Query() query: ReviewFilterQueryDto,
  ): Promise<GoogleReviewsInsights> {
    return this.insightsService.getInsights(await this.viewer(auth), query);
  }

  @Get('snapshots')
  async listSnapshots(
    @Headers('authorization') auth: string | undefined,
    @Query() query: StoreQueryDto,
  ): Promise<GoogleReviewSnapshotItem[]> {
    return this.resultsService.listSnapshots(
      await this.viewer(auth),
      query.storeId,
    );
  }

  @Post('snapshots')
  async createSnapshot(
    @Headers('authorization') auth: string | undefined,
    @Body() dto: CreateSnapshotDto,
  ): Promise<GoogleReviewSnapshotItem> {
    return this.resultsService.createSnapshot(await this.viewer(auth), dto);
  }

  @Get('metrics')
  async listMetrics(
    @Headers('authorization') auth: string | undefined,
    @Query() query: MonthQueryDto,
  ): Promise<GoogleMonthlyMetricItem[]> {
    return this.resultsService.listMetrics(
      await this.viewer(auth),
      query.month,
    );
  }

  @Patch('metrics/:id')
  async updateMetric(
    @Headers('authorization') auth: string | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMetricDto,
  ): Promise<GoogleMonthlyMetricItem> {
    return this.resultsService.updateMetric(await this.viewer(auth), id, dto);
  }

  @Get('scorecards')
  async listScorecards(
    @Headers('authorization') auth: string | undefined,
    @Query() query: MonthQueryDto,
  ): Promise<GoogleScorecardItem[]> {
    return this.resultsService.listScorecards(
      await this.viewer(auth),
      query.month,
    );
  }

  @Patch('scorecards/:id')
  async updateScorecard(
    @Headers('authorization') auth: string | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScorecardDto,
  ): Promise<GoogleScorecardItem> {
    return this.resultsService.updateScorecard(
      await this.viewer(auth),
      id,
      dto,
    );
  }

  @Get('reports')
  async listReports(
    @Headers('authorization') auth: string | undefined,
    @Query() query: ListReportsQueryDto,
  ): Promise<GoogleAiReportSummary[]> {
    return this.reportsService.listReports(await this.viewer(auth), query);
  }

  @Get('reports/:id')
  async getReport(
    @Headers('authorization') auth: string | undefined,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GoogleAiReportDetail> {
    return this.reportsService.getReport(await this.viewer(auth), id);
  }

  @Patch('reports/:id/status')
  async reviewReport(
    @Headers('authorization') auth: string | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewReportDto,
  ): Promise<GoogleAiReportDetail> {
    return this.reportsService.reviewReport(await this.viewer(auth), id, dto);
  }

  private async viewer(authorization: string | undefined): Promise<Viewer> {
    const user = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );
    return {
      id: user.id,
      name: user.name,
      restaurantId: user.restaurantId,
      permissions: user.permissions,
    };
  }
}
