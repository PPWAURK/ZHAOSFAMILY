import * as Sentry from "@sentry/browser";

export type ErrorBoundaryName = "app/error" | "app/global-error";

/** Sends a render error from a Next.js error boundary to Sentry, tagged by boundary. */
export function reportBoundaryError(
  error: Error & { digest?: string },
  boundary: ErrorBoundaryName,
): void {
  Sentry.captureException(error, {
    tags: { boundary },
    extra: { digest: error.digest },
  });
}
