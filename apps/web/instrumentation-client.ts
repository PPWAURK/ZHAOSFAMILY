import * as Sentry from "@sentry/browser";
import { buildSentryOptions } from "@/shared/monitoring/errorReportingConfig";

// Next.js runs this before the app hydrates. NEXT_PUBLIC_* values are inlined
// at build time, so they must be read by their full literal name here.
const sentryOptions = buildSentryOptions({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  nodeEnv: process.env.NODE_ENV,
});

if (sentryOptions) {
  Sentry.init(sentryOptions);
}
