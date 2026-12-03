import type { ErrorEvent } from '@sentry/nestjs';
import { buildSentryOptions, scrubSentryEvent } from './sentry.config';

function makeEvent(overrides: Partial<ErrorEvent> = {}): ErrorEvent {
  return { type: undefined, ...overrides };
}

describe('buildSentryOptions', () => {
  it('returns null when no DSN is configured (Sentry disabled)', () => {
    expect(buildSentryOptions({})).toBeNull();
    expect(buildSentryOptions({ SENTRY_DSN: '' })).toBeNull();
    expect(buildSentryOptions({ SENTRY_DSN: '   ' })).toBeNull();
  });

  it('builds privacy-preserving options from the environment', () => {
    const options = buildSentryOptions({
      SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2',
      SENTRY_ENVIRONMENT: 'production',
      SENTRY_RELEASE: 'abc123',
    });

    expect(options).toMatchObject({
      dsn: 'https://key@o1.ingest.sentry.io/2',
      environment: 'production',
      release: 'abc123',
      tracesSampleRate: 0,
    });
    // Sentry v11 collects bodies, cookies, user info and stack-frame local
    // variables unless told otherwise: all of them must be switched off.
    expect(options?.dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    });
    expect(options?.beforeSend).toBe(scrubSentryEvent);
  });

  it('falls back to NODE_ENV, then "development", for the environment', () => {
    expect(
      buildSentryOptions({ SENTRY_DSN: 'https://k@h/1', NODE_ENV: 'staging' })
        ?.environment,
    ).toBe('staging');
    expect(
      buildSentryOptions({ SENTRY_DSN: 'https://k@h/1' })?.environment,
    ).toBe('development');
  });
});

describe('scrubSentryEvent', () => {
  it('redacts credentials in request headers and drops cookies and body', () => {
    const event = makeEvent({
      request: {
        url: 'https://api.example.com/api/auth/login',
        headers: {
          Authorization: 'Bearer eyJ.secret',
          cookie: 'sid=abc',
          'X-API-Key': 'k-123',
          'User-Agent': 'jest',
        },
        cookies: { sid: 'abc' },
        data: { email: 'a@b.fr', password: 'hunter2' },
      },
    });

    const scrubbed = scrubSentryEvent(event);

    expect(scrubbed?.request?.headers).toEqual({
      Authorization: '[redacted]',
      cookie: '[redacted]',
      'X-API-Key': '[redacted]',
      'User-Agent': 'jest',
    });
    expect(scrubbed?.request?.cookies).toBeUndefined();
    expect(scrubbed?.request?.data).toBeUndefined();
  });

  it('redacts sensitive query parameters in the url and query string', () => {
    const event = makeEvent({
      request: {
        url: 'https://api.example.com/api/auth/reset?token=abc123&lang=fr',
        query_string: 'token=abc123&password=x&lang=fr&api_key=zzz',
      },
    });

    const scrubbed = scrubSentryEvent(event);

    expect(scrubbed?.request?.url).toBe(
      'https://api.example.com/api/auth/reset?token=[redacted]&lang=fr',
    );
    expect(scrubbed?.request?.query_string).toBe(
      'token=[redacted]&password=[redacted]&lang=fr&api_key=[redacted]',
    );
  });

  it('removes personal data from the user object but keeps the numeric id', () => {
    const event = makeEvent({
      user: {
        id: '42',
        email: 'a@b.fr',
        username: 'alice',
        ip_address: '1.2.3.4',
      },
    });

    expect(scrubSentryEvent(event)?.user).toEqual({ id: '42' });
  });

  it('does not mutate the original event', () => {
    const event = makeEvent({
      request: { headers: { authorization: 'Bearer x' }, data: { a: 1 } },
      user: { id: '1', email: 'a@b.fr' },
    });
    const snapshot = JSON.parse(JSON.stringify(event)) as unknown;

    scrubSentryEvent(event);

    expect(JSON.parse(JSON.stringify(event))).toEqual(snapshot);
  });

  it('passes through an event that has no request or user', () => {
    const event = makeEvent({ message: 'boom' });

    expect(scrubSentryEvent(event)).toEqual(event);
  });
});
