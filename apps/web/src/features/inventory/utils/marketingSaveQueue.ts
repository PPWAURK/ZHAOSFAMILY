import { saveMarketingCells } from "@/features/inventory/services/marketingApi";
import type {
  MarketingAdFeeInput,
  MarketingQuantityInput,
} from "@/features/inventory/types/marketing";
import { getSaveQueue, type SaveQueue } from "@/features/inventory/utils/saveQueue";

export type MarketingEdit =
  | ({ kind: "quantity" } & MarketingQuantityInput)
  | ({ kind: "adFee" } & MarketingAdFeeInput);

const GONE_ERROR = "MARKETING_ITEM_NOT_FOUND";

export function quantityKey(itemId: number, restaurantId: number): string {
  return `quantity:${itemId}:${restaurantId}`;
}

export function adFeeKey(month: string, restaurantId: number): string {
  return `adFee:${month}:${restaurantId}`;
}

function send(batch: MarketingEdit[]): Promise<{ success: true }> {
  return saveMarketingCells({
    quantities: batch.flatMap((e) =>
      e.kind === "quantity"
        ? [{ itemId: e.itemId, restaurantId: e.restaurantId, quantity: e.quantity }]
        : [],
    ),
    adFees: batch.flatMap((e) =>
      e.kind === "adFee"
        ? [{ month: e.month, restaurantId: e.restaurantId, amount: e.amount }]
        : [],
    ),
  });
}

export function getMarketingSaveQueue(): SaveQueue<MarketingEdit, { success: true }> {
  return getSaveQueue("marketing", {
    keyOf: (e: MarketingEdit) =>
      e.kind === "quantity"
        ? quantityKey(e.itemId, e.restaurantId)
        : adFeeKey(e.month, e.restaurantId),
    send,
    isRejection: (error) =>
      (error instanceof Error ? error.message : String(error)).includes(GONE_ERROR),
  });
}
