import { Reflector } from '@nestjs/core';
import { UserAwareThrottlerGuard } from './user-aware-throttler.guard';

function createGuard(subject: number | undefined) {
  const authService = {
    getAccessTokenSubject: jest.fn().mockReturnValue(subject),
  };
  const guard = new UserAwareThrottlerGuard(
    [] as never,
    {} as never,
    new Reflector(),
    authService as never,
  );

  return { authService, guard };
}

function track(
  guard: UserAwareThrottlerGuard,
  req: Record<string, unknown>,
): Promise<string> {
  return guard['getTracker'](req);
}

describe('UserAwareThrottlerGuard', () => {
  it('counts a signed-in user by account, not by the store IP they share', async () => {
    const { authService, guard } = createGuard(42);

    const tracker = await track(guard, {
      headers: { authorization: 'Bearer signed.token' },
      ip: '203.0.113.5',
      ips: [],
    });

    expect(tracker).toBe('user:42');
    expect(authService.getAccessTokenSubject).toHaveBeenCalledWith(
      'signed.token',
    );
  });

  it('gives two colleagues on the same IP separate buckets', async () => {
    const first = await track(createGuard(1).guard, {
      headers: { authorization: 'Bearer a.b' },
      ip: '203.0.113.5',
      ips: [],
    });
    const second = await track(createGuard(2).guard, {
      headers: { authorization: 'Bearer c.d' },
      ip: '203.0.113.5',
      ips: [],
    });

    expect(first).not.toBe(second);
  });

  it('falls back to the client IP when the token is invalid or expired', async () => {
    const { guard } = createGuard(undefined);

    const tracker = await track(guard, {
      headers: { authorization: 'Bearer forged.token' },
      ip: '203.0.113.5',
      ips: [],
    });

    expect(tracker).toBe('203.0.113.5');
  });

  it('falls back to the client IP for anonymous requests', async () => {
    const { authService, guard } = createGuard(7);

    const tracker = await track(guard, {
      headers: {},
      ip: '203.0.113.5',
      ips: [],
    });

    expect(tracker).toBe('203.0.113.5');
    expect(authService.getAccessTokenSubject).not.toHaveBeenCalled();
  });
});
