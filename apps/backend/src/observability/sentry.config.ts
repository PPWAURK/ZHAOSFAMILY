import type { ErrorEvent, NodeOptions } from '@sentry/nestjs';

type Env = Readonly<Record<string, string | undefined>>;

const REDACTED = '[redacted]';
const SENSITIVE_HEADERS = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
  'x-monitor-token',
]);
// ?token=…, ?access_token=…, ?password=…, ?api_key=… (name matched in full).
const SENSITIVE_QUERY_PARAM =
  /([?&]|^)([\w-]*(?:token|password|secret|api_?key)[\w-]*)=([^&#]*)/gi;

// Sentry v11 defaults to collecting everything (request bodies, cookies, user
// info, query params, stack-frame local variables). This app handles passwords,
// reset tokens and personal data, so opt out of every category explicitly;
// scrubSentryEvent below is a second line of defence.
const PRIVACY_FIRST_DATA_COLLECTION: NonNullable<
  NodeOptions['dataCollection']
> = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

/**
 * Sentry options built from the environment, or null when SENTRY_DSN is unset
 * (Sentry stays fully disabled — local dev, CI, tests).
 * Errors only: tracing is off, and personal data collection is switched off.
 */
export function buildSentryOptions(env: Env): NodeOptions | null {
  const dsn = env.SENTRY_DSN?.trim();
  if (!dsn) {
    return null;
  }

  return {
    dsn,
    environment: env.SENTRY_ENVIRONMENT || env.NODE_ENV || 'development',
    release: env.SENTRY_RELEASE || undefined,
    tracesSampleRate: 0,
    dataCollection: PRIVACY_FIRST_DATA_COLLECTION,
    beforeSend: scrubSentryEvent,
  };
}

/** Removes credentials and personal data from an event before it leaves the server. */
export function scrubSentryEvent(event: ErrorEvent): ErrorEvent {
  const { request, user, ...rest } = event;
  const scrubbed: ErrorEvent = { ...rest };

  if (request) {
    scrubbed.request = scrubRequest(request);
  }
  if (user) {
    scrubbed.user = user.id === undefined ? {} : { id: user.id };
  }

  return scrubbed;
}

function scrubRequest(
  request: NonNullable<ErrorEvent['request']>,
): NonNullable<ErrorEvent['request']> {
  const scrubbed: NonNullable<ErrorEvent['request']> = { ...request };

  // Bodies and cookies routinely hold passwords / session ids: never send them.
  delete scrubbed.cookies;
  delete scrubbed.data;

  if (request.headers) {
    scrubbed.headers = redactHeaders(request.headers);
  }
  if (typeof request.url === 'string') {
    scrubbed.url = redactQuery(request.url);
  }
  if (typeof request.query_string === 'string') {
    scrubbed.query_string = redactQuery(request.query_string);
  } else if (request.query_string !== undefined) {
    // Non-string shapes (object/tuples) are rare; drop rather than guess.
    delete scrubbed.query_string;
  }

  return scrubbed;
}

function redactHeaders(
  headers: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [
      name,
      SENSITIVE_HEADERS.has(name.toLowerCase()) ? REDACTED : value,
    ]),
  );
}

function redactQuery(text: string): string {
  return text.replace(
    SENSITIVE_QUERY_PARAM,
    (_match, prefix: string, name: string) => `${prefix}${name}=${REDACTED}`,
  );
}
