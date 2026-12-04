"use client";

import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import type { OfficeStore } from "@/features/inventory/types/bureau";
import type { MarketingYear } from "@/features/inventory/types/marketing";
import { formatEuro, formatNumber } from "@/features/inventory/utils/marketingTotals";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  stores: OfficeStore[];
  data: MarketingYear;
};

/** Marketing items summed over the year, per store, with their invoice cost. */
export default function AnnualMarketingTable({ copy, stores, data }: Props) {
  const t = copy.marketing;
  const feeTotal = Object.values(data.adFees).reduce((sum, value) => sum + value, 0);
  const itemTotal = data.items.reduce((sum, item) => sum + item.cost, 0);
  const quantityAt = (name: string, storeId: number) =>
    data.items.find((item) => item.name === name)?.quantities[storeId] ?? 0;

  return (
    <div className={`${styles.tableWrap} ${styles.matrixWrap}`}>
      <table className={`${styles.table} ${styles.matrix}`}>
        <thead>
          <tr>
            <th className={styles.stickyCol}>{t.item}</th>
            {stores.map((store) => (
              <th key={store.id} className={styles.storeHead} title={store.name}>
                {store.name.replace(/^ZHAO\s+/i, "")}
              </th>
            ))}
            <th className={styles.num}>{t.quantity}</th>
            <th className={styles.num}>{t.totalHt}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={styles.stickyCol}>
              {t.adFee}
            </th>
            {stores.map((store) => (
              <td
                key={store.id}
                className={`${styles.num} ${data.adFees[store.id] ? colors.filled : ""}`}
              >
                {formatNumber(data.adFees[store.id], 2)}
              </td>
            ))}
            <td />
            <td className={`${styles.num} ${styles.totalCell}`}>{formatEuro(feeTotal)}</td>
          </tr>
          {data.items.map((item) => (
            <tr key={item.name}>
              <th scope="row" className={styles.stickyCol}>
                {item.name}
              </th>
              {stores.map((store) => {
                const value = quantityAt(item.name, store.id);
                return (
                  <td key={store.id} className={`${styles.num} ${value ? colors.filled : ""}`}>
                    {value || ""}
                  </td>
                );
              })}
              <td className={`${styles.num} ${styles.totalCell} ${colors.total}`}>
                {item.totalQuantity}
              </td>
              <td className={`${styles.num} ${styles.totalCell}`}>{formatEuro(item.cost)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={styles.stickyCol}>
              {copy.total}
            </th>
            {stores.map((store) => (
              <td key={store.id} />
            ))}
            <td />
            <td className={`${styles.num} ${styles.totalCell} ${colors.grandTotal}`}>
              {formatEuro(feeTotal + itemTotal)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
