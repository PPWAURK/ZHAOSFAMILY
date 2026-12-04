"use client";

import { useCallback, useMemo } from "react";

import AnnualMarketingTable from "@/features/inventory/components/AnnualMarketingTable";
import ProductName from "@/features/inventory/components/ProductName";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import { useLoadedData } from "@/features/inventory/hooks/useLoadedData";
import { fetchWithdrawals } from "@/features/inventory/services/bureauInventoryApi";
import { fetchMarketingYear } from "@/features/inventory/services/marketingApi";
import { afterCellSaves } from "@/features/inventory/utils/cellSaveQueue";
import { annualTotals } from "@/features/inventory/utils/withdrawalMatrix";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  supplierId: number;
  year: number;
};

/** 年度汇总: yearly withdrawals per product and store, then marketing items (read-only). */
export default function AnnualSummaryTab({ copy, supplierId, year }: Props) {
  const load = useCallback(
    () => afterCellSaves(() => fetchWithdrawals(supplierId, year)),
    [supplierId, year],
  );
  const loadMarketing = useCallback(() => afterCellSaves(() => fetchMarketingYear(year)), [year]);
  const { data, isLoading, error } = useLoadedData(load);
  const marketing = useLoadedData(loadMarketing);
  const totals = useMemo(() => annualTotals(data?.cells ?? []), [data]);

  if (isLoading) return <div className={styles.empty}>{copy.loading}</div>;
  if (error || !data) return <div className={styles.empty}>{error || copy.loadError}</div>;

  const at = (productId: string, storeId: number) => totals.get(`${productId}:${storeId}`) ?? 0;
  const rowTotal = (productId: string) =>
    data.stores.reduce((sum, store) => sum + at(productId, store.id), 0);
  const colTotal = (storeId: number) =>
    data.products.reduce((sum, product) => sum + at(product.id, storeId), 0);
  const grandTotal = data.products.reduce((sum, product) => sum + rowTotal(product.id), 0);

  return (
    <section className={styles.tab}>
      <p className={styles.hint}>{copy.annual.hint}</p>
      <div className={`${styles.tableWrap} ${styles.matrixWrap}`}>
        <table className={`${styles.table} ${styles.matrix}`}>
          <thead>
            <tr>
              <th className={styles.stickyCol}>{copy.product}</th>
              {data.stores.map((store) => (
                <th key={store.id} className={styles.storeHead} title={store.name}>
                  {store.name.replace(/^ZHAO\s+/i, "")}
                </th>
              ))}
              <th className={styles.num}>{copy.total}</th>
            </tr>
          </thead>
          <tbody>
            {data.products.map((product) => (
              <tr key={product.id}>
                <th scope="row" className={styles.stickyCol}>
                  <ProductName product={product} hiddenTag={copy.hiddenTag} />
                </th>
                {data.stores.map((store) => (
                  <td
                    key={store.id}
                    className={`${styles.num} ${at(product.id, store.id) ? colors.filled : ""}`}
                  >
                    {at(product.id, store.id) || ""}
                  </td>
                ))}
                <td className={`${styles.num} ${styles.totalCell} ${colors.total}`}>
                  {rowTotal(product.id)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={styles.stickyCol}>
                {copy.total}
              </th>
              {data.stores.map((store) => (
                <td key={store.id} className={`${styles.num} ${styles.totalCell} ${colors.total}`}>
                  {colTotal(store.id)}
                </td>
              ))}
              <td className={`${styles.num} ${styles.totalCell} ${colors.grandTotal}`}>
                {grandTotal}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <h2 className={styles.sectionTitle}>{copy.annual.marketingTitle}</h2>
      {marketing.isLoading ? (
        <div className={styles.empty}>{copy.loading}</div>
      ) : marketing.error || !marketing.data ? (
        <div className={styles.empty}>{marketing.error || copy.loadError}</div>
      ) : (
        <AnnualMarketingTable copy={copy} stores={data.stores} data={marketing.data} />
      )}
    </section>
  );
}
