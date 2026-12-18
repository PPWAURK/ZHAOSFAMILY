import {
  Body,
  Controller,
  ForbiddenException,
  Param,
  Patch,
} from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { requestIdMiddleware } from '../observability/request-id.middleware';
import { Audit } from './audit.decorator';
import { AuditModule } from './audit.module';

@Controller('probe')
class ProbeController {
  @Patch('users/:id/roles')
  @Audit({
    action: 'user.roles.update',
    targetType: 'user',
    capture: ['roleNames'],
  })
  update(@Param('id') id: string, @Body() body: { roleNames: string[] }) {
    return { id, roleNames: body.roleNames };
  }

  @Patch('denied/:id')
  @Audit({ action: 'user.delete', targetType: 'user' })
  denied(): never {
    throw new ForbiddenException('INSUFFICIENT_PERMISSIONS');
  }
}

describe('AuditModule wiring (APP_INTERCEPTOR)', () => {
  let app: NestExpressApplication;
  const create = jest
    .fn<Promise<unknown>, [{ data: Record<string, unknown> }]>()
    .mockResolvedValue({});

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AuditModule],
      controllers: [ProbeController],
    })
      .useMocker((token) =>
        token === PrismaService ? { auditLog: { create } } : undefined,
      )
      .compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.set('trust proxy', 1);
    app.use(requestIdMiddleware);
    // Stand-in for the global AuthGuard, which attaches the caller.
    app.use((req: Request, _res: Response, next: NextFunction) => {
      (req as Request & { user?: { id: number } }).user = { id: 7 };
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => create.mockClear());

  const flush = () => new Promise((resolve) => setImmediate(resolve));

  it('writes one audit row for a successful audited route', async () => {
    const httpServer = app.getHttpServer() as Parameters<typeof request>[0];

    await request(httpServer)
      .patch('/probe/users/348/roles')
      .set('X-Forwarded-For', '203.0.113.9')
      .set('User-Agent', 'IntegrationTest/1.0')
      .send({ roleNames: ['admin'], password: 'must-not-be-stored' })
      .expect(200);
    await flush();

    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].data).toMatchObject({
      actorUserId: 7,
      action: 'user.roles.update',
      targetType: 'user',
      targetId: '348',
      outcome: 'success',
      metadata: { roleNames: ['admin'] },
      ip: '203.0.113.9',
      userAgent: 'IntegrationTest/1.0',
    });
    expect(create.mock.calls[0][0].data.requestId).toEqual(expect.any(String));
    expect(JSON.stringify(create.mock.calls[0][0])).not.toContain(
      'must-not-be-stored',
    );
  });

  it('writes a failure row and still returns the original 403', async () => {
    const httpServer = app.getHttpServer() as Parameters<typeof request>[0];

    await request(httpServer).patch('/probe/denied/9').expect(403);
    await flush();

    expect(create.mock.calls[0][0].data).toMatchObject({
      action: 'user.delete',
      targetId: '9',
      outcome: 'failure',
      metadata: { status: 403 },
    });
  });
});
