"use client";

import MarketingCell from "@/features/inventory/components/MarketingCell";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import type { OfficeStore } from "@/features/inventory/types/bureau";
import type { MarketingItem, PriceMode } from "@/features/inventory/types/marketing";
import { quantityKey } from "@/features/inventory/utils/marketingSaveQueue";
import {
  formatNumber,
  invoiceTotal,
  itemQuantity,
  unitPrice,
} from "@/features/inventory/utils/marketingTotals";
import type { CellStatuses } from "@/features/inventory/utils/saveQueue";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  item: MarketingItem;
  stores: OfficeStore[];
  row: number;
  statuses: CellStatuses;
  onPrice: (item: MarketingItem, mode: PriceMode, text: string) => boolean;
  onQuantity: (item: MarketingItem, restaurantId: number, text: string) => boolean;
  onRemove: (item: MarketingItem) => void;
};

const PRICE_COLUMNS = 2;

/** One printed item: unit price, invoice total, quantity per store. */
export default function MarketingItemRow(props: Props) {
  const { copy, item, stores, row, statuses, onPrice, onQuantity, onRemove } = props;
  const t = copy.marketing;

  return (
    <tr>
      <th scope="row" className={styles.stickyCol}>
        <span className={styles.itemName}>{item.name}</span>
        <button type="button" className={styles.linkButton} onClick={() => onRemove(item)}>
          {t.remove}
        </button>
      </th>
      <MarketingCell
        text={formatNumber(unitPrice(item), 4)}
        row={row}
        col={0}
        label={`${item.name} · ${copy.purchases.unitHt}`}
        isDerived={item.priceMode !== "unit"}
        onCommit={(text) => onPrice(item, "unit", text)}
      />
      <MarketingCell
        text={formatNumber(invoiceTotal(item), 2)}
        row={row}
        col={1}
        label={`${item.name} · ${t.totalHt}`}
        isDerived={item.priceMode !== "total"}
        onCommit={(text) => onPrice(item, "total", text)}
      />
      {stores.map((store, index) => (
        <MarketingCell
          key={store.id}
          text={formatNumber(item.quantities[store.id], 0)}
          row={row}
          col={index + PRICE_COLUMNS}
          label={`${item.name} · ${store.name}`}
          status={statuses[quantityKey(item.id, store.id)]}
          onCommit={(text) => onQuantity(item, store.id, text)}
        />
      ))}
      <td className={`${styles.num} ${styles.totalCell} ${colors.total}`}>{itemQuantity(item)}</td>
    </tr>
  );
}
