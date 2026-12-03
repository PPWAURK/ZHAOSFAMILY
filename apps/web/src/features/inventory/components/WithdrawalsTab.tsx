"use client";

import { useCallback, useMemo, useState } from "react";

import WithdrawalMatrix from "@/features/inventory/components/WithdrawalMatrix";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import {
  INVENTORY_RECORDS_COPY,
  type InventoryLang,
} from "@/features/inventory/constants/inventory-records-copy";
import { INVENTORY_SUPPLIER_NAMES } from "@/features/inventory/constants/inventory-copy";
import { useCellAutosave } from "@/features/inventory/hooks/useCellAutosave";
import { useLoadedData } from "@/features/inventory/hooks/useLoadedData";
import { fetchWithdrawals } from "@/features/inventory/services/bureauInventoryApi";
import { fetchRecords } from "@/features/inventory/services/inventoryApi";
import type {
  OfficeProduct,
  OfficeStore,
  SavedCellsResult,
} from "@/features/inventory/types/bureau";
import { afterCellSaves } from "@/features/inventory/utils/cellSaveQueue";
import {
  buildInventoryCsvFileName,
  buildInventoryRecordsCsv,
  getParisMonth,
} from "@/features/inventory/utils/inventoryRecords";
import {
  cellKey,
  indexCells,
  mergeCells,
  monthsUntil,
} from "@/features/inventory/utils/withdrawalMatrix";
import { downloadCsv } from "@/shared/utils/csv";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  lang: InventoryLang;
  supplierId: number;
  year: number;
};

function defaultMonth(year: number): string {
  const current = getParisMonth();
  return current.startsWith(String(year)) ? current : `${year}-12`;
}

/** 月度领用: one month of the products × stores grid, edited in place. */
export default function WithdrawalsTab({ copy, lang, supplierId, year }: Props) {
  const load = useCallback(
    () => afterCellSaves(() => fetchWithdrawals(supplierId, year)),
    [supplierId, year],
  );
  const { data, setData, isLoading, error } = useLoadedData(load);
  const [month, setMonth] = useState(() => defaultMonth(year));
  const [message, setMessage] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const index = useMemo(() => indexCells(data?.cells ?? []), [data]);

  const handleSaved = useCallback(
    (result: SavedCellsResult) => {
      setData((prev) =>
        prev
          ? { ...prev, cells: [...mergeCells(indexCells(prev.cells), result.cells).values()] }
          : prev,
      );
      setMessage(copy.withdrawals.saved);
    },
    [copy.withdrawals.saved, setData],
  );
  const handleRejected = useCallback(() => {
    setMessage(copy.withdrawals.negativeError);
  }, [copy.withdrawals.negativeError]);
  const handleFailed = useCallback(() => {
    setMessage(copy.withdrawals.saveError);
  }, [copy.withdrawals.saveError]);
  const { queue, statuses } = useCellAutosave({
    supplierId,
    onSaved: handleSaved,
    onRejected: handleRejected,
    onFailed: handleFailed,
  });

  function handleCommit(product: OfficeProduct, store: OfficeStore, total: number): void {
    const cell = index.get(cellKey(product.id, store.id, month));
    const fixed = (cell?.platform ?? 0) + (cell?.manual ?? 0);
    setMessage(copy.withdrawals.saving);
    queue({ productId: Number(product.id), restaurantId: store.id, month, extra: total - fixed });
  }

  async function handleExport(): Promise<void> {
    setIsExporting(true);
    try {
      const { records } = await afterCellSaves(() =>
        fetchRecords({ month, supplierIds: [supplierId] }),
      );
      const recordsCopy = INVENTORY_RECORDS_COPY[lang];
      downloadCsv(
        buildInventoryCsvFileName(month),
        buildInventoryRecordsCsv(records, recordsCopy, INVENTORY_SUPPLIER_NAMES),
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : copy.loadError);
    } finally {
      setIsExporting(false);
    }
  }

  if (isLoading) return <div className={styles.empty}>{copy.loading}</div>;
  if (error || !data) return <div className={styles.empty}>{error || copy.loadError}</div>;

  const months = monthsUntil(year, getParisMonth());
  return (
    <section className={styles.tab}>
      <div className={styles.toolbar}>
        <div className={styles.monthPills} role="group" aria-label={copy.withdrawals.month}>
          {months.map((m) => (
            <button
              key={m}
              type="button"
              className={`${styles.pill} ${m === month ? styles.pillActive : ""}`}
              onClick={() => setMonth(m)}
            >
              {m.slice(5)}
            </button>
          ))}
        </div>
        <span className={styles.status} role="status">
          {message}
        </span>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => void handleExport()}
          disabled={isExporting}
        >
          {isExporting ? copy.withdrawals.exporting : copy.withdrawals.exportCsv}
        </button>
      </div>
      <p className={styles.hint}>{copy.withdrawals.hint}</p>
      <div className={colors.legend}>
        <span className={colors.legendItem}>
          <span className={`${colors.swatch} ${colors.platform}`} />
          {copy.withdrawals.legendPlatform}
        </span>
        <span className={colors.legendItem}>
          <span className={`${colors.swatch} ${colors.filled}`} />
          {copy.withdrawals.legendEntry}
        </span>
      </div>
      <WithdrawalMatrix
        copy={copy}
        products={data.products}
        stores={data.stores}
        month={month}
        index={index}
        statuses={statuses}
        onCommit={handleCommit}
      />
    </section>
  );
}
