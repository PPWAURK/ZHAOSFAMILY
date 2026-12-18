import { Prisma } from '@prisma/client';
import { TrafficService } from './traffic.service';

describe('TrafficService', () => {
  type Statement = { sql: string; values: unknown[] };
  type UpdateArgument = {
    where: { date: Date };
    data: {
      pageviews: { increment: number };
      uniqueVisitors: { increment: number };
    };
  };

  function createPrisma(options: {
    visitorInserted: number;
    updateFailures?: Error[];
  }) {
    const statements: Statement[] = [];
    const failures = [...(options.updateFailures ?? [])];
    const update = jest
      .fn<Promise<unknown>, [UpdateArgument]>()
      .mockImplementation(() => {
        const failure = failures.shift();
        return failure ? Promise.reject(failure) : Promise.resolve({});
      });
    const executeRaw = jest
      .fn()
      .mockImplementation(
        (strings: TemplateStringsArray, ...values: unknown[]) => {
          const sql = strings.join('?');
          statements.push({ sql, values });
          return Promise.resolve(
            sql.includes('web_traffic_daily_visitors')
              ? options.visitorInserted
              : 0,
          );
        },
      );
    // No $transaction on purpose: running these statements in one transaction
    // caused the deadlock in ZHAO-BACKEND-3 (shared FK lock then X lock).
    const prisma = { $executeRaw: executeRaw, webTrafficDaily: { update } };

    return { prisma, statements, update };
  }

  it('records a pageview and a new visitor with autocommit statements', async () => {
    const { prisma, statements, update } = createPrisma({ visitorInserted: 1 });
    const service = new TrafficService(prisma as never);

    await service.recordWebPageview('2c5cda49-9b0b-4202-b3cb-d46c2e8052db');

    expect(statements).toHaveLength(2);
    expect(statements[0].sql).toContain(
      'INSERT IGNORE INTO web_traffic_daily ',
    );
    expect(statements[1].sql).toContain(
      'INSERT IGNORE INTO web_traffic_daily_visitors',
    );
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].data).toEqual({
      pageviews: { increment: 1 },
      uniqueVisitors: { increment: 1 },
    });
  });

  it('does not count a returning visitor twice', async () => {
    const { prisma, update } = createPrisma({ visitorInserted: 0 });
    const service = new TrafficService(prisma as never);

    await service.recordWebPageview('2c5cda49-9b0b-4202-b3cb-d46c2e8052db');

    expect(update.mock.calls[0][0].data).toEqual({
      pageviews: { increment: 1 },
      uniqueVisitors: { increment: 0 },
    });
  });

  it('retries the counter update once on a write conflict without re-inserting the visitor', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError('deadlock', {
      code: 'P2034',
      clientVersion: 'test',
    });
    const { prisma, statements, update } = createPrisma({
      visitorInserted: 1,
      updateFailures: [conflict],
    });
    const service = new TrafficService(prisma as never);

    await service.recordWebPageview('2c5cda49-9b0b-4202-b3cb-d46c2e8052db');

    expect(update).toHaveBeenCalledTimes(2);
    expect(
      statements.filter((s) => s.sql.includes('web_traffic_daily_visitors')),
    ).toHaveLength(1);
    expect(update.mock.calls[1][0].data.uniqueVisitors).toEqual({
      increment: 1,
    });
  });

  it('returns zeros before the first pageview of the day', async () => {
    const service = new TrafficService({
      webTrafficDaily: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    } as never);

    await expect(service.getTodayWebTraffic()).resolves.toMatchObject({
      period: '今日',
      pageviews: 0,
      visitors: 0,
    });
  });
});
