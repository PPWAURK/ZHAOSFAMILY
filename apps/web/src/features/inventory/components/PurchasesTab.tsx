"use client";

import { useCallback, useState } from "react";

import PurchaseQuickAdd from "@/features/inventory/components/PurchaseQuickAdd";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import { useLoadedData } from "@/features/inventory/hooks/useLoadedData";
import {
  deletePurchase,
  fetchPurchases,
  fetchWithdrawals,
} from "@/features/inventory/services/bureauInventoryApi";
import type { PurchaseItem } from "@/features/inventory/types/bureau";
import { toParisDate } from "@/features/inventory/utils/inventoryRecords";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  supplierId: number;
  year: number;
};

/** 进货: quick add line, then the year's purchases (filter = price history). */
export default function PurchasesTab({ copy, supplierId, year }: Props) {
  const [productFilter, setProductFilter] = useState("");
  const [message, setMessage] = useState("");
  const t = copy.purchases;
  const loadProducts = useCallback(
    () => fetchWithdrawals(supplierId, year).then((r) => r.products),
    [supplierId, year],
  );
  const loadPurchases = useCallback(
    () => fetchPurchases(supplierId, year, productFilter || undefined),
    [supplierId, year, productFilter],
  );
  const products = useLoadedData(loadProducts);
  const purchases = useLoadedData(loadPurchases);

  async function handleDelete(item: PurchaseItem): Promise<void> {
    if (!window.confirm(t.removeConfirm)) return;
    try {
      await deletePurchase(item.id);
      purchases.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : copy.loadError);
    }
  }

  const productOptions = products.data ?? [];
  const unitById = new Map(productOptions.map((p) => [p.id, p.unit]));
  return (
    <section className={styles.tab}>
      <p className={styles.hint}>{t.hint}</p>
      <PurchaseQuickAdd copy={copy} products={productOptions} onCreated={purchases.reload} />
      <div className={styles.toolbar}>
        <label className={styles.field}>
          <span>{t.history}</span>
          <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
            <option value="">{t.allProducts}</option>
            {productOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {[p.nameCn, p.unit].filter(Boolean).join(" ")}
              </option>
            ))}
          </select>
        </label>
        <span className={styles.status} role="status">
          {message}
        </span>
      </div>
      {purchases.isLoading ? (
        <div className={styles.empty}>{copy.loading}</div>
      ) : purchases.error ? (
        <div className={styles.empty}>{purchases.error}</div>
      ) : (purchases.data ?? []).length === 0 ? (
        <div className={styles.empty}>{copy.empty}</div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{t.date}</th>
                <th>{copy.product}</th>
                <th className={styles.num}>{t.quantity}</th>
                <th className={styles.num}>{t.totalHt}</th>
                <th className={styles.num}>{t.unitHt}</th>
                <th>{t.note}</th>
                <th>{t.handler}</th>
                <th aria-label={t.remove} />
              </tr>
            </thead>
            <tbody>
              {(purchases.data ?? []).map((item) => (
                <tr key={item.id}>
                  <td className={styles.date}>{toParisDate(item.date)}</td>
                  <td>
                    {[item.productNameCn, unitById.get(item.productId)].filter(Boolean).join(" ")}
                  </td>
                  <td className={`${styles.num} ${colors.incoming}`}>{item.quantity}</td>
                  <td className={styles.num}>{item.totalPriceHt ?? ""}</td>
                  <td className={styles.num}>{item.unitPriceHt ?? ""}</td>
                  <td>{item.note ?? ""}</td>
                  <td>{item.handlerName ?? ""}</td>
                  <td className={styles.actions}>
                    <button
                      type="button"
                      className={styles.linkButton}
                      onClick={() => void handleDelete(item)}
                    >
                      {t.remove}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
