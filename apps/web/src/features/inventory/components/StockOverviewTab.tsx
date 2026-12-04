"use client";

import { useCallback, useState } from "react";

import ProductName from "@/features/inventory/components/ProductName";
import StockCountCell from "@/features/inventory/components/StockCountCell";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import { useLoadedData } from "@/features/inventory/hooks/useLoadedData";
import { createAdjustment, fetchOverview } from "@/features/inventory/services/bureauInventoryApi";
import type { OverviewLine } from "@/features/inventory/types/bureau";
import { afterCellSaves } from "@/features/inventory/utils/cellSaveQueue";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  supplierId: number;
  year: number;
};

function stockColor(value: number): string {
  if (value < 0) return colors.stockNegative;
  return value === 0 ? colors.stockZero : colors.stockOk;
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

/** 库存总览: opening + purchased − withdrawn + adjustment = remaining. */
export default function StockOverviewTab({ copy, supplierId, year }: Props) {
  const load = useCallback(
    () => afterCellSaves(() => fetchOverview(supplierId, year)),
    [supplierId, year],
  );
  const { data, isLoading, error, reload } = useLoadedData(load);
  const [message, setMessage] = useState("");
  const t = copy.overview;

  async function handleCount(line: OverviewLine, countedQuantity: number): Promise<void> {
    try {
      const result = await createAdjustment({ productId: Number(line.id), countedQuantity });
      setMessage(t.countSaved(result.delta));
      reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : copy.loadError);
      throw err;
    }
  }

  if (isLoading && !data) return <div className={styles.empty}>{copy.loading}</div>;
  if (error || !data) return <div className={styles.empty}>{error || copy.loadError}</div>;
  if (data.lines.length === 0) return <div className={styles.empty}>{copy.empty}</div>;

  return (
    <section className={styles.tab}>
      <div className={styles.toolbar}>
        <p className={styles.hint}>{t.hint}</p>
        <span className={styles.status} role="status">
          {message}
        </span>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>{copy.product}</th>
              <th className={`${styles.num} ${colors.opening}`}>{t.opening}</th>
              <th className={`${styles.num} ${colors.incoming}`}>{t.purchased}</th>
              <th className={`${styles.num} ${colors.outgoing}`}>{t.withdrawn}</th>
              <th className={`${styles.num} ${colors.adjust}`}>{t.adjustment}</th>
              <th className={styles.num}>{t.remaining}</th>
              <th className={styles.countCol}>{t.countColumn}</th>
              <th className={styles.num}>{t.lastPrice}</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line) => (
              <tr key={line.id}>
                <td>
                  <ProductName product={line} hiddenTag={copy.hiddenTag} />
                </td>
                <td className={`${styles.num} ${colors.opening}`}>{line.opening}</td>
                <td className={`${styles.num} ${colors.incoming}`}>{line.purchased}</td>
                <td className={`${styles.num} ${colors.outgoing}`}>{line.withdrawn}</td>
                <td className={`${styles.num} ${colors.adjust}`}>
                  {line.adjustment ? signed(line.adjustment) : ""}
                </td>
                <td className={`${styles.num} ${styles.remaining} ${stockColor(line.remaining)}`}>
                  {line.remaining}
                </td>
                <td className={styles.countCol}>
                  <StockCountCell
                    copy={copy}
                    line={line}
                    onCount={(counted) => handleCount(line, counted).catch(() => undefined)}
                    onInvalid={() => setMessage(t.countInvalid)}
                  />
                </td>
                <td className={styles.num}>
                  {line.lastUnitPriceHt ? `${line.lastUnitPriceHt} €` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
