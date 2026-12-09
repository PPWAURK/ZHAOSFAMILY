import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { GoogleReviewRepliesService } from './google-review-replies.service';
import { GoogleReviewReportsService } from './google-review-reports.service';
import { GoogleReviewInsightsService } from './google-review-insights.service';
import { GoogleReviewResultsService } from './google-review-results.service';
import { GoogleReviewsScopeService } from './google-reviews-scope.service';
import { GoogleReviewsController } from './google-reviews.controller';
import { GoogleReviewsService } from './google-reviews.service';
import { ReviewsPipelineTokenGuard } from './guards/reviews-pipeline-token.guard';
import { PipelineRecordsService } from './pipeline/pipeline-records.service';
import { PipelineController } from './pipeline/pipeline.controller';
import { UserNamesService } from './user-names.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [GoogleReviewsController, PipelineController],
  providers: [
    GoogleReviewsScopeService,
    GoogleReviewsService,
    GoogleReviewResultsService,
    GoogleReviewInsightsService,
    GoogleReviewReportsService,
    GoogleReviewRepliesService,
    PipelineRecordsService,
    ReviewsPipelineTokenGuard,
    UserNamesService,
  ],
})
export class GoogleReviewsModule {}
