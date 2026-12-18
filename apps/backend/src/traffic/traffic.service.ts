import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { retryOnConflict } from '../prisma/retry-on-conflict';
import type { TodayWebTraffic } from './traffic.types';

@Injectable()
export class TrafficService {
  constructor(private readonly prismaService: PrismaService) {}

  async recordWebPageview(visitorId: string): Promise<void> {
    const date = startOfUtcDay(new Date());
    const visitorHash = hashDailyVisitorId(visitorId, date);

    // Deliberately not one transaction: inside a transaction the visitor insert
    // holds a shared lock on the daily row (foreign key) and the update then
    // needs an exclusive one, so two concurrent pageviews deadlocked
    // (ZHAO-BACKEND-3). As separate autocommit statements each lock is released
    // immediately. A failure between them can only under-count by one.
    await this.prismaService.$executeRaw`
      INSERT IGNORE INTO web_traffic_daily (date) VALUES (${date})
    `;

    const createdVisitor = await this.prismaService.$executeRaw`
      INSERT IGNORE INTO web_traffic_daily_visitors (date, visitor_hash)
      VALUES (${date}, ${visitorHash})
    `;

    // Retried alone so a retry never re-inserts (and so never re-counts) the
    // visitor.
    await retryOnConflict(() =>
      this.prismaService.webTrafficDaily.update({
        where: { date },
        data: {
          pageviews: { increment: 1 },
          uniqueVisitors: { increment: createdVisitor },
        },
      }),
    );
  }

  async getTodayWebTraffic(): Promise<TodayWebTraffic> {
    const date = startOfUtcDay(new Date());
    const traffic = await this.prismaService.webTrafficDaily.findUnique({
      where: { date },
      select: {
        pageviews: true,
        uniqueVisitors: true,
      },
    });

    return {
      date: date.toISOString().slice(0, 10),
      period: '今日',
      pageviews: traffic?.pageviews ?? 0,
      visitors: traffic?.uniqueVisitors ?? 0,
    };
  }
}

function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function hashDailyVisitorId(visitorId: string, date: Date): string {
  return createHash('sha256')
    .update(`${date.toISOString()}:${visitorId}`)
    .digest('hex');
}
