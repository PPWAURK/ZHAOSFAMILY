// Must be the FIRST import of main.ts so Sentry can instrument modules loaded
// after it. SENTRY_DSN is read from the real process environment (docker
// `env_file` injects it in prod); a DSN that only exists in a local .env file is
// not visible yet, which is fine — Sentry is meant for deployed environments.
import * as Sentry from '@sentry/nestjs';
import { buildSentryOptions } from './observability/sentry.config';

const sentryOptions = buildSentryOptions(process.env);

if (sentryOptions) {
  Sentry.init(sentryOptions);
}
