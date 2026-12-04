"use client";

import { useMemo } from "react";

import { useAutosave } from "@/features/inventory/hooks/useAutosave";
import type { SavedCellsResult } from "@/features/inventory/types/bureau";
import { getCellSaveQueue } from "@/features/inventory/utils/cellSaveQueue";
import type { SaveListener } from "@/features/inventory/utils/saveQueue";

export type { CellStatus } from "@/features/inventory/utils/saveQueue";

type Options = Omit<SaveListener<SavedCellsResult>, "onStatus"> & { supplierId: number };

/** Autosave of the monthly withdrawal grid. */
export function useCellAutosave({ supplierId, ...callbacks }: Options) {
  const saveQueue = useMemo(() => getCellSaveQueue(supplierId), [supplierId]);
  return useAutosave(saveQueue, callbacks);
}
