import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SkipThrottle, ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AuthService } from '../auth/auth.service';
import { THROTTLER_OPTIONS } from './throttle.config';
import { ThrottleByAccount } from './throttle-presets';
import { UserAwareThrottlerGuard } from './user-aware-throttler.guard';

const STORE_IP = '203.0.113.5';

@Controller()
class ProbeController {
  @Get('ping')
  ping(): string {
    return 'ok';
  }

  @Post('login')
  @ThrottleByAccount({ perAccount: 5, perAddress: 30 })
  login(): string {
    return 'ok';
  }

  @Get('photo')
  @SkipThrottle({ default: true })
  photo(): string {
    return 'ok';
  }
}

// "user-7" is a valid token for user 7; anything else is rejected.
const fakeAuthService = {
  getAccessTokenSubject: (token: string | undefined): number | undefined =>
    token?.startsWith('user-')
      ? Number(token.slice('user-'.length))
      : undefined,
};

async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(THROTTLER_OPTIONS)],
    controllers: [ProbeController],
    providers: [
      { provide: APP_GUARD, useClass: UserAwareThrottlerGuard },
      { provide: AuthService, useValue: fakeAuthService },
    ],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  app.set('trust proxy', 1);
  // Listen once: supertest otherwise re-binds an ephemeral port per request.
  await app.listen(0, '127.0.0.1');

  return app;
}

describe('rate limiting wiring', () => {
  let app: INestApplication;
  let http: App;

  beforeEach(async () => {
    app = await createApp();
    http = app.getHttpServer() as App;
  });

  afterEach(async () => {
    await app.close();
  });

  const get = (path: string, userId?: number, ip = STORE_IP) => {
    const req = request(http).get(path).set('X-Forwarded-For', ip);
    return userId ? req.set('Authorization', `Bearer user-${userId}`) : req;
  };

  const login = (email: string, ip = STORE_IP) =>
    request(http)
      .post('/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password: 'irrelevant' });

  it('lets 25 colleagues on one store IP each use their own request budget', async () => {
    for (let userId = 1; userId <= 25; userId += 1) {
      for (let call = 0; call < 20; call += 1) {
        const response = await get('/ping', userId);
        expect(response.status).toBe(200);
      }
    }
  });

  it('still caps one account at 100 requests a minute', async () => {
    for (let call = 0; call < 100; call += 1) {
      expect((await get('/ping', 7)).status).toBe(200);
    }

    expect((await get('/ping', 7)).status).toBe(429);
  });

  it('does not let a forged token escape the per-IP limit', async () => {
    for (let call = 0; call < 100; call += 1) {
      await request(http)
        .get('/ping')
        .set('X-Forwarded-For', STORE_IP)
        .set('Authorization', 'Bearer forged-token');
    }

    const response = await request(http)
      .get('/ping')
      .set('X-Forwarded-For', STORE_IP)
      .set('Authorization', 'Bearer forged-token');

    expect(response.status).toBe(429);
  });

  it('caps anonymous callers per IP', async () => {
    for (let call = 0; call < 100; call += 1) {
      expect((await get('/ping')).status).toBe(200);
    }

    expect((await get('/ping')).status).toBe(429);
  });

  it('lets a whole store log in at once from one IP', async () => {
    for (let staff = 1; staff <= 25; staff += 1) {
      const response = await login(`staff${staff}@example.com`);
      expect(response.status).toBe(201);
    }
  });

  it('still blocks repeated password guesses on a single account', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await login('target@example.com')).status).toBe(201);
    }

    expect((await login('target@example.com')).status).toBe(429);
    expect((await login('TARGET@example.com ')).status).toBe(429);
  });

  it('still blocks one IP from spraying many accounts', async () => {
    for (let victim = 1; victim <= 30; victim += 1) {
      expect((await login(`victim${victim}@example.com`)).status).toBe(201);
    }

    expect((await login('victim31@example.com')).status).toBe(429);
  });

  it('does not count routes that opt out of the default budget', async () => {
    for (let call = 0; call < 150; call += 1) {
      expect((await get('/photo')).status).toBe(200);
    }
  });

  it('keeps a per-IP backstop above all accounts on the same address', async () => {
    let blocked = false;

    for (let userId = 1; userId <= 12 && !blocked; userId += 1) {
      for (let call = 0; call < 100; call += 1) {
        const response = await get('/ping', userId);
        if (response.status === 429) {
          blocked = true;
          break;
        }
      }
    }

    expect(blocked).toBe(true);
  });
});
