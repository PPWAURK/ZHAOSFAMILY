import type { NextFunction, Request, Response } from 'express';
import { getRequestContext, getRequestId } from './request-context';
import {
  REQUEST_ID_HEADER,
  requestIdMiddleware,
  resolveRequestId,
} from './request-id.middleware';

function createResponse() {
  return { setHeader: jest.fn() } as unknown as Response & {
    setHeader: jest.Mock;
  };
}

function createRequest(headerValue?: string | string[]) {
  return {
    headers:
      headerValue === undefined ? {} : { [REQUEST_ID_HEADER]: headerValue },
  } as unknown as Request;
}

describe('resolveRequestId', () => {
  it('keeps a well-formed incoming id', () => {
    expect(resolveRequestId('abc-123_DEF.456')).toBe('abc-123_DEF.456');
  });

  it('generates a uuid when no id is supplied', () => {
    expect(resolveRequestId(undefined)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it.each([
    ['too short', 'abc'],
    ['too long', 'a'.repeat(65)],
    ['contains spaces', 'abc def 12345'],
    ['contains newline (log injection)', 'abcdefgh\nINJECTED'],
    ['contains html', '<script>alert(1)</script>'],
  ])('replaces an unsafe incoming id (%s)', (_label, value) => {
    const resolved = resolveRequestId(value);

    expect(resolved).not.toBe(value);
    expect(resolved).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('uses the first value when the header is repeated', () => {
    expect(resolveRequestId(['first-id-123', 'second-id-456'])).toBe(
      'first-id-123',
    );
  });

  it('returns a different id on every call', () => {
    expect(resolveRequestId(undefined)).not.toBe(resolveRequestId(undefined));
  });
});

describe('requestIdMiddleware', () => {
  it('echoes the request id in the response header', () => {
    const res = createResponse();
    const next = jest.fn();

    requestIdMiddleware(createRequest('client-supplied-1'), res, next);

    expect(res.setHeader).toHaveBeenCalledWith(
      'X-Request-Id',
      'client-supplied-1',
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('exposes the id to downstream code through the request context', async () => {
    const res = createResponse();
    let seenInside: string | undefined;
    let seenAfterAwait: string | undefined;
    const next: NextFunction = () => {
      seenInside = getRequestId();
      void Promise.resolve().then(() => {
        seenAfterAwait = getRequestId();
      });
    };

    requestIdMiddleware(createRequest('ctx-request-1'), res, next);
    await new Promise((resolve) => setImmediate(resolve));

    expect(seenInside).toBe('ctx-request-1');
    expect(seenAfterAwait).toBe('ctx-request-1');
    expect(getRequestId()).toBeUndefined();
  });

  it('exposes the client ip and user agent for the audit log', () => {
    let seen: { ip?: string; userAgent?: string } = {};
    const req = {
      headers: { 'user-agent': 'Mozilla/5.0 Test' },
      ip: '203.0.113.9',
    } as unknown as Request;

    requestIdMiddleware(req, createResponse(), () => {
      seen = getRequestContext() ?? {};
    });

    expect(seen).toMatchObject({
      ip: '203.0.113.9',
      userAgent: 'Mozilla/5.0 Test',
    });
  });

  it('isolates concurrent requests from each other', async () => {
    const seen: string[] = [];
    const makeNext =
      (delayMs: number): NextFunction =>
      () => {
        setTimeout(() => seen.push(getRequestId() ?? 'none'), delayMs);
      };

    requestIdMiddleware(
      createRequest('request-aaaa-1'),
      createResponse(),
      makeNext(20),
    );
    requestIdMiddleware(
      createRequest('request-bbbb-2'),
      createResponse(),
      makeNext(5),
    );
    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(seen).toEqual(['request-bbbb-2', 'request-aaaa-1']);
  });
});
