"use client";

import { useCallback, useMemo, useState } from "react";

import type { MarketingCopy } from "@/features/inventory/constants/marketing-copy";
import { useAutosave } from "@/features/inventory/hooks/useAutosave";
import { useLoadedData } from "@/features/inventory/hooks/useLoadedData";
import {
  createMarketingItem,
  deleteMarketingItem,
  fetchMarketingMonth,
  updateMarketingItem,
} from "@/features/inventory/services/marketingApi";
import type {
  MarketingItem,
  MarketingMonth,
  PriceMode,
} from "@/features/inventory/types/marketing";
import { parseAmount } from "@/features/inventory/utils/marketingInput";
import { getMarketingSaveQueue } from "@/features/inventory/utils/marketingSaveQueue";
import { afterCellSaves } from "@/features/inventory/utils/saveQueue";
import { parseCellInput } from "@/features/inventory/utils/withdrawalMatrix";

const FEE_DECIMALS = 2;
const PRICE_DECIMALS: Record<PriceMode, number> = { unit: 6, total: 2 };

/** One month of marketing expenses with its edits. */
export function useMarketingMonth(month: string, copy: MarketingCopy, loadError: string) {
  const load = useCallback(() => afterCellSaves(() => fetchMarketingMonth(month)), [month]);
  const { data, setData, isLoading, error, reload } = useLoadedData(load);
  const [message, setMessage] = useState("");
  const saveQueue = useMemo(() => getMarketingSaveQueue(), []);
  const { queue, statuses } = useAutosave(saveQueue, {
    onSaved: () => setMessage(copy.saved),
    onRejected: () => {
      setMessage(copy.gone);
      reload();
    },
    onFailed: () => setMessage(copy.saveError),
  });

  function reject(): false {
    setMessage(copy.invalid);
    return false;
  }

  function update(change: (current: MarketingMonth) => MarketingMonth): void {
    setData((current) => (current ? change(current) : current));
  }

  function updateItem(id: number, change: (item: MarketingItem) => MarketingItem): void {
    update((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? change(i) : i)) }));
  }

  async function run(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (err) {
      const text = err instanceof Error ? err.message : loadError;
      setMessage(text.includes("MARKETING_ITEM_EXISTS") ? copy.exists : text);
    }
  }

  function setAdFee(restaurantId: number, text: string): boolean {
    const amount = text === "" ? 0 : parseAmount(text, FEE_DECIMALS);
    if (amount === null) return reject();
    update((d) => ({ ...d, adFees: { ...d.adFees, [restaurantId]: amount } }));
    setMessage(copy.saving);
    queue({ kind: "adFee", month, restaurantId, amount });
    return true;
  }

  function setQuantity(item: MarketingItem, restaurantId: number, text: string): boolean {
    const quantity = parseCellInput(text);
    if (quantity === null) return reject();
    updateItem(item.id, (i) => ({
      ...i,
      quantities: { ...i.quantities, [restaurantId]: quantity },
    }));
    setMessage(copy.saving);
    queue({ kind: "quantity", itemId: item.id, restaurantId, quantity });
    return true;
  }

  function setPrice(item: MarketingItem, priceMode: PriceMode, text: string): boolean {
    const price = text === "" ? null : parseAmount(text, PRICE_DECIMALS[priceMode]);
    if (text !== "" && price === null) return reject();
    void run(async () => {
      const saved = await updateMarketingItem(item.id, { priceMode, price });
      // Quantities stay local: some may still be waiting in the save queue.
      updateItem(item.id, (i) => ({ ...i, priceMode: saved.priceMode, price: saved.price }));
      setMessage(copy.saved);
    });
    return true;
  }

  async function addItem(name: string): Promise<boolean> {
    let isAdded = false;
    await run(async () => {
      const item = await createMarketingItem({ month, name });
      update((d) => ({ ...d, items: [...d.items, item] }));
      isAdded = true;
    });
    return isAdded;
  }

  function removeItem(item: MarketingItem): void {
    if (!window.confirm(copy.removeConfirm(item.name))) return;
    void run(async () => {
      await saveQueue.drain();
      await deleteMarketingItem(item.id);
      update((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }));
    });
  }

  const actions = { setAdFee, setQuantity, setPrice, addItem, removeItem };
  return { data, isLoading, error, message, statuses, ...actions };
}
