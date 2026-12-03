import { saveWithdrawalCells } from "@/features/inventory/services/bureauInventoryApi";
import type { SavedCellsResult, WithdrawalCellInput } from "@/features/inventory/types/bureau";
import { cellKey } from "@/features/inventory/utils/withdrawalMatrix";

export type CellStatus = "pending" | "saving" | "saved" | "error";
export type CellStatuses = Readonly<Record<string, CellStatus>>;

export type CellSaveListener = {
  onSaved: (result: SavedCellsResult) => void;
  onRejected: () => void;
  onFailed: () => void;
  onStatus: (statuses: CellStatuses) => void;
};

export type CellSaveQueue = {
  queue: (input: WithdrawalCellInput) => void;
  /** Sends everything now; stops early if a save fails (it is then retried). */
  drain: () => Promise<void>;
  subscribe: (listener: CellSaveListener) => () => void;
  statuses: () => CellStatuses;
  hasUnsaved: () => boolean;
  dispose: () => void;
};

const BATCH_DELAY_MS = 800;
const RETRY_DELAY_MS = 5000;
const MAX_CELLS_PER_SAVE = 100;
const NEGATIVE_ERROR = "CELL_TOTAL_NEGATIVE";

function inputKey(input: WithdrawalCellInput): string {
  return cellKey(String(input.productId), input.restaurantId, input.month);
}

function isRejection(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes(NEGATIVE_ERROR);
}

/**
 * Batches cell edits: one request at a time, at most 100 cells, the last
 * typed value wins, failed saves are retried. It lives outside React, so
 * leaving the grid never drops an edit.
 */
function createCellSaveQueue(supplierId: number): CellSaveQueue {
  const pending = new Map<string, WithdrawalCellInput>();
  let statuses: CellStatuses = {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inFlight: Promise<boolean> | null = null;
  let listener: CellSaveListener | null = null;
  let hasUnreportedRejection = false;

  function setStatus(keys: string[], status: CellStatus): void {
    statuses = { ...statuses, ...Object.fromEntries(keys.map((k) => [k, status])) };
    listener?.onStatus(statuses);
  }

  function clearTimer(): void {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  function schedule(delay: number): void {
    clearTimer();
    timer = setTimeout(() => void flush(), delay);
  }

  function handleFailure(keys: string[], error: unknown): void {
    const rejected = isRejection(error);
    if (rejected) keys.forEach((k) => pending.delete(k));
    setStatus(keys, "error");
    if (!rejected) listener?.onFailed();
    else if (listener) listener.onRejected();
    else hasUnreportedRejection = true;
  }

  async function sendBatch(): Promise<boolean> {
    const batch = [...pending.values()].slice(0, MAX_CELLS_PER_SAVE);
    const keys = batch.map(inputKey);
    setStatus(keys, "saving");
    try {
      const result = await saveWithdrawalCells(supplierId, batch);
      // Keep cells edited again while this request was in flight.
      batch.forEach((input, i) => {
        if (pending.get(keys[i]) === input) pending.delete(keys[i]);
      });
      setStatus(
        keys.filter((k) => !pending.has(k)),
        "saved",
      );
      listener?.onSaved(result);
      return true;
    } catch (error: unknown) {
      handleFailure(keys, error);
      return false;
    }
  }

  function flush(): Promise<boolean> {
    clearTimer();
    if (inFlight) return inFlight;
    if (pending.size === 0) return Promise.resolve(true);
    inFlight = sendBatch().then((isSaved) => {
      inFlight = null;
      if (pending.size > 0 && !timer) schedule(isSaved ? BATCH_DELAY_MS : RETRY_DELAY_MS);
      return isSaved;
    });
    return inFlight;
  }

  return {
    queue(input) {
      const key = inputKey(input);
      pending.set(key, input);
      setStatus([key], "pending");
      schedule(BATCH_DELAY_MS);
    },
    async drain() {
      while (pending.size > 0 || inFlight) {
        if (!(await flush())) return;
      }
    },
    subscribe(next) {
      listener = next;
      if (hasUnreportedRejection) next.onRejected();
      hasUnreportedRejection = false;
      return () => {
        if (listener === next) listener = null;
      };
    },
    statuses: () => statuses,
    hasUnsaved: () => pending.size > 0 || inFlight !== null,
    dispose() {
      clearTimer();
      pending.clear();
    },
  };
}

const queues = new Map<number, CellSaveQueue>();
let isUnloadGuarded = false;

function guardUnload(): void {
  if (isUnloadGuarded || typeof window === "undefined") return;
  isUnloadGuarded = true;
  window.addEventListener("beforeunload", (event) => {
    if (![...queues.values()].some((q) => q.hasUnsaved())) return;
    event.preventDefault();
    event.returnValue = "";
  });
}

export function getCellSaveQueue(supplierId: number): CellSaveQueue {
  guardUnload();
  const existing = queues.get(supplierId);
  if (existing) return existing;
  const created = createCellSaveQueue(supplierId);
  queues.set(supplierId, created);
  return created;
}

/** Loads data only after queued edits have been sent, so views are not stale. */
export async function afterCellSaves<T>(load: () => Promise<T>): Promise<T> {
  await Promise.all([...queues.values()].map((q) => q.drain()));
  return load();
}

/** Forgets all queues (tests). */
export function resetCellSaveQueues(): void {
  queues.forEach((q) => q.dispose());
  queues.clear();
}
