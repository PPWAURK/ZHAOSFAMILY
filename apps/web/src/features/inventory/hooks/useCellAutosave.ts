"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { WithdrawalCellInput } from "@/features/inventory/types/bureau";
import {
  getCellSaveQueue,
  type CellSaveListener,
  type CellStatuses,
} from "@/features/inventory/utils/cellSaveQueue";

export type { CellStatus } from "@/features/inventory/utils/cellSaveQueue";

type Options = Omit<CellSaveListener, "onStatus"> & { supplierId: number };

/** Connects the grid to the supplier's save queue and sends edits on leave. */
export function useCellAutosave({ supplierId, ...callbacks }: Options) {
  const saveQueue = useMemo(() => getCellSaveQueue(supplierId), [supplierId]);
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

  const queue = useCallback(
    (input: WithdrawalCellInput) => saveQueue.queue(input),
    [saveQueue],
  );

  return { queue, statuses };
}
