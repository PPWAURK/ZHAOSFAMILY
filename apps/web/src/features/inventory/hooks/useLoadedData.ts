"use client";

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";

type Loaded<T> = {
  data: T | null;
  setData: Dispatch<SetStateAction<T | null>>;
  isLoading: boolean;
  error: string;
  reload: () => void;
};

/** Loads data whenever `load` changes; ignores responses that arrive late. */
export function useLoadedData<T>(load: () => Promise<T>): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError("");
    load()
      .then((result) => {
        if (isCurrent) setData(result);
      })
      .catch((err: unknown) => {
        if (isCurrent) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [load, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, setData, isLoading, error, reload };
}
