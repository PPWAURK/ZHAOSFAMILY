"use client";

import { useState, type FormEvent } from "react";

import MarketingTable from "@/features/inventory/components/MarketingTable";
import MonthPills from "@/features/inventory/components/MonthPills";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import { useMarketingMonth } from "@/features/inventory/hooks/useMarketingMonth";
import { getParisMonth } from "@/features/inventory/utils/inventoryRecords";
import { formatEuro, monthSummary } from "@/features/inventory/utils/marketingTotals";
import { defaultMonth, monthsUntil } from "@/features/inventory/utils/withdrawalMatrix";
import { Field, TextField } from "@/shared/ui";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = { copy: InventoryCopy; year: number };

type MonthProps = { copy: InventoryCopy; month: string };

function MarketingMonthView({ copy, month }: MonthProps) {
  const t = copy.marketing;
  const marketing = useMarketingMonth(month, t, copy.loadError);
  const [name, setName] = useState("");
  const { data } = marketing;

  async function handleAdd(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (name.trim() && (await marketing.addItem(name.trim()))) setName("");
  }

  if (marketing.isLoading && !data) return <div className={styles.empty}>{copy.loading}</div>;
  if (marketing.error || !data) {
    return <div className={styles.empty}>{marketing.error || copy.loadError}</div>;
  }
  const summary = monthSummary(data.items, data.adFees);

  return (
    <>
      <form className={styles.quickAdd} onSubmit={(event) => void handleAdd(event)}>
        <Field label={t.item} className={styles.fieldWide}>
          <TextField
            value={name}
            maxLength={120}
            placeholder={t.itemName}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <button type="submit" className={styles.primaryButton}>
          {t.addItem}
        </button>
      </form>
      <div className={styles.toolbar}>
        <p className={styles.hint}>
          {t.monthTotal} <strong>{formatEuro(summary.total)}</strong> = {t.adFeesTotal}{" "}
          {formatEuro(summary.adFees)} + {t.itemsTotal} {formatEuro(summary.items)}
        </p>
        <span className={styles.status} role="status">
          {marketing.message}
        </span>
      </div>
      {summary.unallocated > 0 ? (
        <p className={styles.formError}>{t.unallocated(formatEuro(summary.unallocated))}</p>
      ) : null}
      <MarketingTable
        copy={copy}
        data={data}
        statuses={marketing.statuses}
        onAdFee={marketing.setAdFee}
        onPrice={marketing.setPrice}
        onQuantity={marketing.setQuantity}
        onRemove={marketing.removeItem}
      />
    </>
  );
}

/** Marketing 开销: advertising fees and printed items of one month. */
export default function MarketingTab({ copy, year }: Props) {
  const [month, setMonth] = useState(() => defaultMonth(year));

  return (
    <section className={styles.tab}>
      <div className={styles.toolbar}>
        <MonthPills
          months={monthsUntil(year, getParisMonth())}
          month={month}
          label={copy.withdrawals.month}
          onSelect={setMonth}
        />
      </div>
      <p className={styles.hint}>{copy.marketing.hint}</p>
      <MarketingMonthView key={month} copy={copy} month={month} />
    </section>
  );
}
