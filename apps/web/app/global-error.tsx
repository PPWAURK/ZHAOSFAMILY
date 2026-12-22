"use client";

import { useEffect } from "react";
import { usePreferredLanguage } from "@/shared/hooks/usePreferredLanguage";
import { getBoundaryCopy, resolveBoundaryLanguage } from "@/shared/monitoring/boundaryCopy";
import { reportBoundaryError } from "@/shared/monitoring/errorReporting";

interface GlobalErrorPageProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

/**
 * Last resort: replaces the root layout when it fails, so it renders its own
 * <html> and <body> and cannot rely on providers or global styles.
 */
export default function GlobalErrorPage({ error, reset }: GlobalErrorPageProps) {
  const [language] = usePreferredLanguage();
  const copy = getBoundaryCopy(language);

  useEffect(() => {
    reportBoundaryError(error, "app/global-error");
  }, [error]);

  return (
    <html lang={resolveBoundaryLanguage(language)}>
      <body style={{ padding: "3rem 1.5rem", textAlign: "center", fontFamily: "sans-serif" }}>
        <h1>{copy.title}</h1>
        <p>{copy.body}</p>
        <button type="button" onClick={reset}>
          {copy.retry}
        </button>
      </body>
    </html>
  );
}
