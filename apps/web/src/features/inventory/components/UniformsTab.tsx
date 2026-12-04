"use client";

import { useCallback } from "react";

import UniformRulesForm from "@/features/inventory/components/UniformRulesForm";
import UniformStoreTable from "@/features/inventory/components/UniformStoreTable";
import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import { useLoadedData } from "@/features/inventory/hooks/useLoadedData";
import { fetchUniformOverview } from "@/features/inventory/services/uniformAdminApi";
import { afterCellSaves } from "@/features/inventory/utils/saveQueue";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = { copy: InventoryCopy; year: number };

/** 工服限量: allowance per person, store headcounts and what is left. */
export default function UniformsTab({ copy, year }: Props) {
  const load = useCallback(() => afterCellSaves(() => fetchUniformOverview(year)), [year]);
  const { data, error, reload } = useLoadedData(load);
  const t = copy.uniforms;

  // Reloads after a save keep the tables on screen.
  if (!data) {
    return <div className={styles.empty}>{error ? copy.loadError : copy.loading}</div>;
  }

  return (
    <section className={styles.tab}>
      <p className={styles.hint}>{t.hint(data.priceFactor)}</p>
      <UniformRulesForm copy={t} data={data} onSaved={reload} />
      <UniformStoreTable copy={t} data={data} onSaved={reload} />
    </section>
  );
}
