import type { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditController } from './audit.controller';
import { AuditQueryService } from './audit-query.service';

const PERMISSIONS = ['system.permission.manage'];

describe('GET /audit-logs (wired like production)', () => {
  let app: NestExpressApplication;
  const findMany = jest.fn<
    Promise<unknown[]>,
    [{ where: object; take: number }]
  >();
  const getPermissionsForToken = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [
        AuditQueryService,
        { provide: PrismaService, useValue: { auditLog: { findMany } } },
        { provide: AuthService, useValue: { getPermissionsForToken } },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    findMany.mockReset().mockResolvedValue([]);
    getPermissionsForToken.mockReset().mockResolvedValue(PERMISSIONS);
  });

  const server = () => app.getHttpServer() as Parameters<typeof request>[0];

  it('answers 200 with items and a null cursor for a permitted caller', async () => {
    const res = await request(server())
      .get('/audit-logs?action=auth.login&outcome=failure&limit=5')
      .set('Authorization', 'Bearer t')
      .expect(200);

    expect(res.body).toEqual({ items: [], nextCursor: null });
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { action: 'auth.login', outcome: 'failure' },
      take: 6,
    });
  });

  it('answers 403 without the permission and never queries', async () => {
    getPermissionsForToken.mockResolvedValue([]);

    await request(server())
      .get('/audit-logs')
      .set('Authorization', 'Bearer t')
      .expect(403);

    expect(findMany).not.toHaveBeenCalled();
  });

  it.each([
    '/audit-logs?limit=1000',
    '/audit-logs?outcome=maybe',
    '/audit-logs?cursor=abc',
    '/audit-logs?from=not-a-date',
    '/audit-logs?unknown=1',
  ])('rejects bad input %s with 400', async (url) => {
    await request(server())
      .get(url)
      .set('Authorization', 'Bearer t')
      .expect(400);

    expect(findMany).not.toHaveBeenCalled();
  });
});
