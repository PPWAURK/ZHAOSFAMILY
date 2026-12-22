"use client";

import { useEffect } from "react";
import { usePreferredLanguage } from "@/shared/hooks/usePreferredLanguage";
import { getBoundaryCopy } from "@/shared/monitoring/boundaryCopy";
import { reportBoundaryError } from "@/shared/monitoring/errorReporting";

interface ErrorPageProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

/** Catches render errors below the root layout and reports them to Sentry. */
export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const [language] = usePreferredLanguage();
  const copy = getBoundaryCopy(language);

  useEffect(() => {
    reportBoundaryError(error, "app/error");
  }, [error]);

  return (
    <main style={{ padding: "3rem 1.5rem", textAlign: "center" }}>
      <h1>{copy.title}</h1>
      <p>{copy.body}</p>
      <button type="button" onClick={reset}>
        {copy.retry}
      </button>
    </main>
  );
}
