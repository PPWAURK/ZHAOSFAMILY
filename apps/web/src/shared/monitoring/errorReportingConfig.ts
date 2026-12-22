import type { BrowserOptions } from "@sentry/browser";

export interface SentryEnvironmentInput {
  readonly dsn: string | undefined;
  readonly nodeEnv: string | undefined;
}

/**
 * Sentry options for the browser, or null when no DSN is configured.
 * Without a DSN nothing is initialised, so local and unconfigured builds
 * never send events.
 */
export function buildSentryOptions(input: SentryEnvironmentInput): BrowserOptions | null {
  const dsn = input.dsn?.trim();

  if (!dsn) {
    return null;
  }

  return {
    dsn,
    environment: input.nodeEnv === "production" ? "production" : "development",
    // Error monitoring only: no performance traces. The browser SDK attaches no
    // user identity. Dropping IP addresses is a Sentry project setting
    // ("Prevent Storing of IP Addresses"), not an SDK option.
    tracesSampleRate: 0,
  };
}
