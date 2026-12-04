"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { CellStatuses, SaveListener, SaveQueue } from "@/features/inventory/utils/saveQueue";

type Callbacks<Result> = Omit<SaveListener<Result>, "onStatus">;

/** Connects a grid to its save queue and sends edits when the grid is left. */
export function useAutosave<Input, Result>(
  saveQueue: SaveQueue<Input, Result>,
  callbacks: Callbacks<Result>,
) {
  const [statuses, setStatuses] = useState<CellStatuses>(() => saveQueue.statuses());
  const latest = useRef(callbacks);
  latest.current = callbacks;

  useEffect(() => {
    setStatuses(saveQueue.statuses());
    const unsubscribe = saveQueue.subscribe({
      onSaved: (result) => latest.current.onSaved(result),
      onRejected: () => latest.current.onRejected(),
      onFailed: () => latest.current.onFailed(),
      onStatus: setStatuses,
    });
    return () => {
      unsubscribe();
      void saveQueue.drain();
    };
  }, [saveQueue]);

  const queue = useCallback((input: Input) => saveQueue.queue(input), [saveQueue]);

  return { queue, statuses };
}
