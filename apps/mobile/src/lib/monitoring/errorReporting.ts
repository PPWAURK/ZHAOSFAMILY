import * as Sentry from "@sentry/react-native";
import { buildErrorReportingOptions } from "./errorReportingConfig";

// EXPO_PUBLIC_* values are inlined by Metro at build time, so the full literal
// name must be read here. EAS provides it per build profile.
const options = buildErrorReportingOptions({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  isDevelopmentBuild: __DEV__,
});

let initialised = false;

/** Starts crash and error reporting once. A no-op without a DSN (local dev). */
export function initErrorReporting(): void {
  if (initialised || !options) {
    return;
  }

  Sentry.init(options);
  initialised = true;
}

/** Wraps the root component so React render errors reach Sentry too. */
export const withErrorReporting = Sentry.wrap;
