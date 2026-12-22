import { buildSentryOptions } from "@/shared/monitoring/errorReportingConfig";

describe("buildSentryOptions", () => {
  test("returns null when no DSN is configured, so local and unconfigured builds never report", () => {
    expect(buildSentryOptions({ dsn: undefined, nodeEnv: "production" })).toBeNull();
  });

  test("treats a blank DSN as not configured", () => {
    expect(buildSentryOptions({ dsn: "   ", nodeEnv: "production" })).toBeNull();
  });

  test("keeps the DSN and tags production builds as production", () => {
    const options = buildSentryOptions({
      dsn: "https://key@o1.ingest.de.sentry.io/2",
      nodeEnv: "production",
    });

    expect(options).toMatchObject({
      dsn: "https://key@o1.ingest.de.sentry.io/2",
      environment: "production",
    });
  });

  test("tags non-production builds as development", () => {
    const options = buildSentryOptions({
      dsn: "https://key@o1.ingest.de.sentry.io/2",
      nodeEnv: "development",
    });

    expect(options.environment).toBe("development");
  });

  test("records no performance traces", () => {
    const options = buildSentryOptions({
      dsn: "https://key@o1.ingest.de.sentry.io/2",
      nodeEnv: "production",
    });

    expect(options.tracesSampleRate).toBe(0);
  });
});
