import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { THROTTLER_OPTIONS } from './throttle/throttle.config';
import { UserAwareThrottlerGuard } from './throttle/user-aware-throttler.guard';
import { AbcScoresModule } from './abc-scores/abc-scores.module';
import { GoogleReviewsModule } from './google-reviews/google-reviews.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuditAdminModule } from './audit/audit-admin.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CaseSharesModule } from './case-shares/case-shares.module';
import { DashboardNewsModule } from './dashboard-news/dashboard-news.module';
import { ExamBankModule } from './exam-bank/exam-bank.module';
import { HealthModule } from './health/health.module';
import { InventoryModule } from './inventory/inventory.module';
import { UniformQuotaModule } from './uniform-quota/uniform-quota.module';
import { MailModule } from './mail/mail.module';
import { MediaModule } from './media/media.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrdersModule } from './orders/orders.module';
import { PermissionsModule } from './permissions/permissions.module';
import { PresenceModule } from './presence/presence.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { RecruitmentRequestsModule } from './recruitment-requests/recruitment-requests.module';
import { RecipesModule } from './recipes/recipes.module';
import { RestaurantsModule } from './restaurants/restaurants.module';
import { SuppliersModule } from './suppliers/suppliers.module';
import { TrainingModule } from './training/training.module';
import { TrafficModule } from './traffic/traffic.module';
import { WaitingQueueModule } from './waiting-queue/waiting-queue.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    ThrottlerModule.forRoot(THROTTLER_OPTIONS),
    PrismaModule,
    AuditModule,
    AuditAdminModule,
    AuthModule,
    AnalyticsModule,
    AbcScoresModule,
    GoogleReviewsModule,
    CaseSharesModule,
    DashboardNewsModule,
    ExamBankModule,
    HealthModule,
    ProductsModule,
    RecruitmentRequestsModule,
    RecipesModule,
    RestaurantsModule,
    SuppliersModule,
    OrdersModule,
    InventoryModule,
    UniformQuotaModule,
    PermissionsModule,
    PresenceModule,
    TrafficModule,
    TrainingModule,
    MediaModule,
    MailModule,
    NotificationsModule,
    WaitingQueueModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: UserAwareThrottlerGuard }],
})
export class AppModule {}
