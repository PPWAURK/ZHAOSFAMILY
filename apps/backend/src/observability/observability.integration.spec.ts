import {
  BadRequestException,
  Controller,
  Get,
  INestApplication,
  Logger,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as Sentry from '@sentry/nestjs';
import request from 'supertest';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { RequestIdLogger } from './request-id.logger';
import { requestIdMiddleware } from './request-id.middleware';

jest.mock('@sentry/nestjs', () => ({
  captureException: jest.fn(),
}));

@Controller('probe')
class ProbeController {
  private readonly logger = new Logger('Probe');

  @Get('ok')
  ok(): { fine: boolean } {
    this.logger.log('handling ok');
    return { fine: true };
  }

  @Get('bad')
  bad(): never {
    throw new BadRequestException(['name must be a string']);
  }

  @Get('boom')
  async boom(): Promise<never> {
    await Promise.resolve();
    throw new Error('connect ECONNREFUSED mysql://root:pw@db:3306');
  }
}

/** Same wiring order as main.ts. */
async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [ProbeController],
  }).compile();
  const app = moduleRef.createNestApplication({ logger: false });

  app.useLogger(new RequestIdLogger({ colors: false }));
  app.use(requestIdMiddleware);
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();

  return app;
}

describe('observability wiring (middleware + filter + logger)', () => {
  let app: INestApplication;
  let stdoutSpy: jest.SpyInstance;
  let stderrSpy: jest.SpyInstance;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.mocked(Sentry.captureException).mockClear();
    stdoutSpy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    stderrSpy = jest
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
  });

  afterEach(() => {
    stdoutSpy.mockRestore();
    stderrSpy.mockRestore();
  });

  const httpServer = (): Parameters<typeof request>[0] =>
    app.getHttpServer() as Parameters<typeof request>[0];

  const written = (spy: jest.SpyInstance): string =>
    spy.mock.calls.map((call: unknown[]) => String(call[0])).join('');

  it('generates a request id, returns it, and tags logs written during the request', async () => {
    const res = await request(httpServer()).get('/probe/ok').expect(200);

    const requestId = res.headers['x-request-id'];
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body).toEqual({ fine: true });
    expect(written(stdoutSpy)).toContain(`[Probe] [req:${requestId}]`);
  });

  it('honours a safe client-supplied request id', async () => {
    const res = await request(httpServer())
      .get('/probe/ok')
      .set('X-Request-Id', 'client-trace-0001')
      .expect(200);

    expect(res.headers['x-request-id']).toBe('client-trace-0001');
  });

  it('replaces an unsafe client-supplied request id', async () => {
    const res = await request(httpServer())
      .get('/probe/ok')
      .set('X-Request-Id', 'bad id with spaces')
      .expect(200);

    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('leaves 4xx responses exactly as Nest produces them and does not report them', async () => {
    const res = await request(httpServer()).get('/probe/bad').expect(400);

    expect(res.body).toEqual({
      message: ['name must be a string'],
      error: 'Bad Request',
      statusCode: 400,
    });
    expect(res.headers['x-request-id']).toBeDefined();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('answers unknown errors with a generic 500, logs with the request id, and reports to Sentry', async () => {
    const res = await request(httpServer()).get('/probe/boom').expect(500);

    const requestId = res.headers['x-request-id'];
    expect(res.body).toEqual({
      statusCode: 500,
      message: 'Internal server error',
      requestId,
    });
    expect(JSON.stringify(res.body)).not.toContain('mysql://');
    expect(written(stderrSpy)).toContain(`[req ${requestId}]`);
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    expect(Sentry.captureException).toHaveBeenCalledWith(expect.any(Error), {
      tags: { request_id: requestId },
    });
  });
});
