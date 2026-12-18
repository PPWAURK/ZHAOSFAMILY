import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';
import { Audit, actorFromSessionResult } from './audit.decorator';
import { AuditInterceptor } from './audit.interceptor';
import type { AuditEntry } from './audit.types';

class Probe {
  @Audit({
    action: 'user.role.update',
    targetType: 'user',
    capture: ['roleNames'],
  })
  withCapture(): void {}

  @Audit({ action: 'user.delete', targetType: 'user' })
  plain(): void {}

  @Audit({
    action: 'auth.login',
    capture: ['email'],
    actorFromResult: actorFromSessionResult,
  })
  login(): void {}

  notAudited(): void {}
}

function createContext(
  handlerName: keyof Probe,
  request: object,
): ExecutionContext {
  return {
    getHandler: () => Probe.prototype[handlerName],
    getClass: () => Probe,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function setup() {
  const record = jest
    .fn<Promise<void>, [AuditEntry]>()
    .mockResolvedValue(undefined);
  const interceptor = new AuditInterceptor(new Reflector(), {
    record,
  } as never);

  return { interceptor, record };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('AuditInterceptor', () => {
  const request = {
    user: { id: 7 },
    params: { id: '348' },
    body: { roleNames: ['admin'], password: 'leak' },
  };

  it('records a success with actor, target and only the captured body fields', async () => {
    const { interceptor, record } = setup();
    const next: CallHandler = { handle: () => of({ ok: true }) };

    await lastValueFrom(
      interceptor.intercept(createContext('withCapture', request), next),
    );
    await flush();

    expect(record).toHaveBeenCalledWith({
      action: 'user.role.update',
      actorUserId: 7,
      targetType: 'user',
      targetId: '348',
      outcome: 'success',
      metadata: { roleNames: ['admin'] },
    });
  });

  it('never copies uncaptured body fields', async () => {
    const { interceptor, record } = setup();

    await lastValueFrom(
      interceptor.intercept(createContext('plain', request), {
        handle: () => of(1),
      }),
    );
    await flush();

    expect(record.mock.calls[0][0].metadata).toEqual({});
  });

  it('records a failure with the status and rethrows the original error', async () => {
    const { interceptor, record } = setup();
    const error = Object.assign(new Error('forbidden'), { status: 403 });

    await expect(
      lastValueFrom(
        interceptor.intercept(createContext('plain', request), {
          handle: () => throwError(() => error),
        }),
      ),
    ).rejects.toBe(error);
    await flush();

    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'user.delete',
        outcome: 'failure',
        metadata: { status: 403 },
      }),
    );
  });

  it('records status 500 for non-HTTP errors', async () => {
    const { interceptor, record } = setup();

    await expect(
      lastValueFrom(
        interceptor.intercept(createContext('plain', request), {
          handle: () => throwError(() => new Error('boom')),
        }),
      ),
    ).rejects.toThrow('boom');
    await flush();

    expect(record.mock.calls[0][0].metadata).toEqual({ status: 500 });
  });

  it('ignores routes without @Audit', async () => {
    const { interceptor, record } = setup();

    await lastValueFrom(
      interceptor.intercept(createContext('notAudited', request), {
        handle: () => of(1),
      }),
    );
    await flush();

    expect(record).not.toHaveBeenCalled();
  });

  it('records a null actor when the request has no user', async () => {
    const { interceptor, record } = setup();

    await lastValueFrom(
      interceptor.intercept(createContext('plain', { params: {}, body: {} }), {
        handle: () => of(1),
      }),
    );
    await flush();

    expect(record.mock.calls[0][0]).toMatchObject({ actorUserId: null });
  });

  describe('actorFromResult (public routes such as login)', () => {
    const publicRequest = {
      params: {},
      body: { email: 'a@b.fr', password: 'secret-pass' },
    };

    it('takes the actor from the response when the request has no user', async () => {
      const { interceptor, record } = setup();

      await lastValueFrom(
        interceptor.intercept(createContext('login', publicRequest), {
          handle: () => of({ accessToken: 't', user: { id: 42 } }),
        }),
      );
      await flush();

      expect(record).toHaveBeenCalledWith({
        action: 'auth.login',
        actorUserId: 42,
        targetType: undefined,
        targetId: undefined,
        outcome: 'success',
        metadata: { email: 'a@b.fr' },
      });
    });

    it('records a failed login with the attempted email and no actor', async () => {
      const { interceptor, record } = setup();
      const error = Object.assign(new Error('nope'), { status: 401 });

      await expect(
        lastValueFrom(
          interceptor.intercept(createContext('login', publicRequest), {
            handle: () => throwError(() => error),
          }),
        ),
      ).rejects.toBe(error);
      await flush();

      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'failure',
          actorUserId: null,
          metadata: { email: 'a@b.fr', status: 401 },
        }),
      );
    });

    it('falls back to null when the response has no user id', async () => {
      const { interceptor, record } = setup();

      await lastValueFrom(
        interceptor.intercept(createContext('login', publicRequest), {
          handle: () => of({ message: 'x' }),
        }),
      );
      await flush();

      expect(record.mock.calls[0][0].actorUserId).toBeNull();
    });
  });
});
