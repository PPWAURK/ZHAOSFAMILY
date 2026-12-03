"use client";

import MatrixCell from "@/features/inventory/components/MatrixCell";
import ProductName from "@/features/inventory/components/ProductName";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import type { CellStatus } from "@/features/inventory/hooks/useCellAutosave";
import type { OfficeProduct, OfficeStore, WithdrawalCell } from "@/features/inventory/types/bureau";
import { cellKey, sumCells } from "@/features/inventory/utils/withdrawalMatrix";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  products: OfficeProduct[];
  stores: OfficeStore[];
  month: string;
  index: ReadonlyMap<string, WithdrawalCell>;
  statuses: Record<string, CellStatus>;
  onCommit: (product: OfficeProduct, store: OfficeStore, total: number) => void;
};

/** Products × stores grid of one month, with row and column totals. */
export default function WithdrawalMatrix({
  copy,
  products,
  stores,
  month,
  index,
  statuses,
  onCommit,
}: Props) {
  const inMonth = (cell: WithdrawalCell) => cell.month === month;
  const grandTotal = sumCells(index, inMonth);

  return (
    <div className={`${styles.tableWrap} ${styles.matrixWrap}`}>
      <table className={`${styles.table} ${styles.matrix}`}>
        <thead>
          <tr>
            <th className={styles.stickyCol}>{copy.product}</th>
            {stores.map((store) => (
              <th key={store.id} className={styles.storeHead} title={store.name}>
                {store.name.replace(/^ZHAO\s+/i, "")}
              </th>
            ))}
            <th className={styles.num}>{copy.total}</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product, row) => (
            <tr key={product.id}>
              <th scope="row" className={styles.stickyCol}>
                <ProductName product={product} hiddenTag={copy.hiddenTag} />
              </th>
              {stores.map((store, col) => {
                const key = cellKey(product.id, store.id, month);
                return (
                  <MatrixCell
                    key={key}
                    cell={index.get(key)}
                    row={row}
                    col={col}
                    status={statuses[key]}
                    platformTag={copy.withdrawals.platformTag}
                    breakdown={copy.withdrawals.breakdown}
                    label={`${product.nameCn} · ${store.name}`}
                    onCommit={(total) => onCommit(product, store, total)}
                  />
                );
              })}
              <td className={`${styles.num} ${styles.totalCell} ${colors.total}`}>
                {sumCells(index, (c) => inMonth(c) && c.productId === product.id)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={styles.stickyCol}>
              {copy.total}
            </th>
            {stores.map((store) => (
              <td key={store.id} className={`${styles.num} ${styles.totalCell} ${colors.total}`}>
                {sumCells(index, (c) => inMonth(c) && c.restaurantId === store.id)}
              </td>
            ))}
            <td className={`${styles.num} ${styles.totalCell} ${colors.grandTotal}`}>
              {grandTotal}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
