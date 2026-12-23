import type { ErrorEvent } from "@sentry/react-native";
import {
  buildErrorReportingOptions,
  scrubBreadcrumb,
  scrubErrorEvent,
  stripUrlQuery,
} from "@/lib/monitoring/errorReportingConfig";

const DSN = "https://key@o1.ingest.de.sentry.io/2";

describe("buildErrorReportingOptions", () => {
  test("returns null when no DSN is configured, so nothing is initialised", () => {
    expect(buildErrorReportingOptions({ dsn: undefined, isDevelopmentBuild: false })).toBeNull();
    expect(buildErrorReportingOptions({ dsn: "   ", isDevelopmentBuild: false })).toBeNull();
  });

  test("reports crashes only, with personal data and screenshots switched off", () => {
    const options = buildErrorReportingOptions({ dsn: ` ${DSN} `, isDevelopmentBuild: false });

    expect(options).toMatchObject({
      dsn: DSN,
      environment: "production",
      tracesSampleRate: 0,
      sendDefaultPii: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
    });
  });

  test("tags development builds so they do not mix with production", () => {
    const options = buildErrorReportingOptions({ dsn: DSN, isDevelopmentBuild: true });

    expect(options?.environment).toBe("development");
  });
});

describe("stripUrlQuery", () => {
  test("drops the query string and the fragment", () => {
    expect(stripUrlQuery("https://api.example.com/a?token=abc&x=1#frag")).toBe(
      "https://api.example.com/a",
    );
  });

  test("leaves a plain URL untouched", () => {
    expect(stripUrlQuery("https://api.example.com/a")).toBe("https://api.example.com/a");
  });
});

describe("scrubBreadcrumb", () => {
  test("strips the query from the request URL a breadcrumb carries", () => {
    const result = scrubBreadcrumb({
      category: "xhr",
      data: { url: "https://a.com/x?token=1", status: 200 },
    });

    expect(result.data).toEqual({ url: "https://a.com/x", status: 200 });
  });

  test("returns breadcrumbs without a URL unchanged", () => {
    const breadcrumb = { category: "ui.click", message: "Button" };

    expect(scrubBreadcrumb(breadcrumb)).toBe(breadcrumb);
  });
});

describe("scrubErrorEvent", () => {
  test("removes the user and request details and cleans breadcrumb URLs", () => {
    const event = {
      user: { id: "7", email: "a@b.c", ip_address: "1.2.3.4" },
      request: {
        url: "https://api.example.com/auth?token=secret",
        method: "POST",
        headers: { a: "b" },
        data: "pw",
      },
      breadcrumbs: [{ category: "xhr", data: { url: "https://api.example.com/x?code=1" } }],
    } as unknown as ErrorEvent;

    const result = scrubErrorEvent(event);

    expect(result.user).toBeUndefined();
    expect(result.request).toEqual({ url: "https://api.example.com/auth", method: "POST" });
    expect(result.breadcrumbs?.[0]?.data?.url).toBe("https://api.example.com/x");
  });

  test("handles an event with no request or breadcrumbs", () => {
    const result = scrubErrorEvent({ message: "boom" } as unknown as ErrorEvent);

    expect(result.request).toBeUndefined();
    expect(result.breadcrumbs).toBeUndefined();
  });
});
