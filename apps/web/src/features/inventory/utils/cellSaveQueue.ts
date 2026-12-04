import { saveWithdrawalCells } from "@/features/inventory/services/bureauInventoryApi";
import type { SavedCellsResult, WithdrawalCellInput } from "@/features/inventory/types/bureau";
import { getSaveQueue, type SaveQueue } from "@/features/inventory/utils/saveQueue";
import { cellKey } from "@/features/inventory/utils/withdrawalMatrix";

export {
  afterCellSaves,
  resetSaveQueues as resetCellSaveQueues,
} from "@/features/inventory/utils/saveQueue";

const NEGATIVE_ERROR = "CELL_TOTAL_NEGATIVE";

/** Save queue of the monthly withdrawal grid of one supplier. */
export function getCellSaveQueue(
  supplierId: number,
): SaveQueue<WithdrawalCellInput, SavedCellsResult> {
  return getSaveQueue(`withdrawals:${supplierId}`, {
    keyOf: (input) => cellKey(String(input.productId), input.restaurantId, input.month),
    send: (batch) => saveWithdrawalCells(supplierId, batch),
    isRejection: (error) =>
      (error instanceof Error ? error.message : String(error)).includes(NEGATIVE_ERROR),
  });
}
