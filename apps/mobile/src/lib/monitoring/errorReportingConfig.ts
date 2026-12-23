import type { Breadcrumb, ErrorEvent, ReactNativeOptions } from "@sentry/react-native";

export interface ErrorReportingInput {
  readonly dsn: string | undefined;
  /** React Native's `__DEV__` flag: true for Metro/dev-client builds. */
  readonly isDevelopmentBuild: boolean;
}

/**
 * Sentry options for the app, or null when no DSN is configured. Without a DSN
 * nothing is initialised, so local runs and unconfigured builds never send
 * events.
 */
export function buildErrorReportingOptions(input: ErrorReportingInput): ReactNativeOptions | null {
  const dsn = input.dsn?.trim();

  if (!dsn) {
    return null;
  }

  return {
    dsn,
    environment: input.isDevelopmentBuild ? "development" : "production",
    // Crashes and unhandled errors only: no performance traces.
    tracesSampleRate: 0,
    // The app handles personal data and tokens: never attach IP/user defaults,
    // screenshots or view hierarchies, and strip URLs before anything leaves.
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeSend: scrubErrorEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}

const QUERY_OR_FRAGMENT = /[?#].*$/;

/** Drops the query string and fragment (tokens often travel there). */
export function stripUrlQuery(url: string): string {
  return url.replace(QUERY_OR_FRAGMENT, "");
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  const url = breadcrumb.data?.url;

  if (typeof url !== "string") {
    return breadcrumb;
  }

  return { ...breadcrumb, data: { ...breadcrumb.data, url: stripUrlQuery(url) } };
}

/** Removes user identity and request details (keeping a query-free URL) before sending. */
export function scrubErrorEvent(event: ErrorEvent): ErrorEvent {
  const { request } = event;

  return {
    ...event,
    user: undefined,
    request: request?.url ? { url: stripUrlQuery(request.url), method: request.method } : undefined,
    breadcrumbs: event.breadcrumbs?.map(scrubBreadcrumb),
  };
}
