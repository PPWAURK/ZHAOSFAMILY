"use client";

import MarketingCell from "@/features/inventory/components/MarketingCell";
import MarketingItemRow from "@/features/inventory/components/MarketingItemRow";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import type {
  MarketingItem,
  MarketingMonth,
  PriceMode,
} from "@/features/inventory/types/marketing";
import { adFeeKey } from "@/features/inventory/utils/marketingSaveQueue";
import {
  formatEuro,
  formatNumber,
  monthSummary,
  storeCost,
} from "@/features/inventory/utils/marketingTotals";
import type { CellStatuses } from "@/features/inventory/utils/saveQueue";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  data: MarketingMonth;
  statuses: CellStatuses;
  onAdFee: (restaurantId: number, text: string) => boolean;
  onPrice: (item: MarketingItem, mode: PriceMode, text: string) => boolean;
  onQuantity: (item: MarketingItem, restaurantId: number, text: string) => boolean;
  onRemove: (item: MarketingItem) => void;
};

const PRICE_COLUMNS = 2;

/** Items × stores of one month, with the advertising fee row and store totals. */
export default function MarketingTable(props: Props) {
  const { copy, data, statuses, onAdFee, ...itemActions } = props;
  const t = copy.marketing;
  const { month, stores, items, adFees } = data;
  const summary = monthSummary(items, adFees);

  return (
    <div className={`${styles.tableWrap} ${styles.matrixWrap}`}>
      <table className={`${styles.table} ${styles.matrix}`}>
        <thead>
          <tr>
            <th className={styles.stickyCol}>{t.item}</th>
            <th className={styles.storeHead}>{copy.purchases.unitHt}</th>
            <th className={styles.storeHead}>{t.totalHt}</th>
            {stores.map((store) => (
              <th key={store.id} className={styles.storeHead} title={store.name}>
                {store.name.replace(/^ZHAO\s+/i, "")}
              </th>
            ))}
            <th className={styles.num}>{t.quantity}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={styles.stickyCol}>
              {t.adFee}
            </th>
            <td colSpan={PRICE_COLUMNS} />
            {stores.map((store, index) => (
              <MarketingCell
                key={store.id}
                text={formatNumber(adFees[store.id], 2)}
                row={0}
                col={index + PRICE_COLUMNS}
                label={`${t.adFee} · ${store.name}`}
                status={statuses[adFeeKey(month, store.id)]}
                onCommit={(text) => onAdFee(store.id, text)}
              />
            ))}
            <td />
          </tr>
          {items.map((item, index) => (
            <MarketingItemRow
              key={item.id}
              copy={copy}
              item={item}
              stores={stores}
              row={index + 1}
              statuses={statuses}
              {...itemActions}
            />
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={styles.stickyCol}>
              {t.storeTotal}
            </th>
            <td colSpan={PRICE_COLUMNS} className={`${styles.num} ${styles.totalCell}`}>
              {formatEuro(summary.items)}
            </td>
            {stores.map((store) => (
              <td key={store.id} className={`${styles.num} ${styles.totalCell} ${colors.total}`}>
                {storeCost(items, adFees, store.id).toFixed(2)}
              </td>
            ))}
            <td className={`${styles.num} ${styles.totalCell} ${colors.grandTotal}`}>
              {summary.total.toFixed(2)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
