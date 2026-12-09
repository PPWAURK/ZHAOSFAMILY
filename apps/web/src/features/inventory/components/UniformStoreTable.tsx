"use client";

import { useState } from "react";

import type { UniformCopy } from "@/features/inventory/constants/uniform-copy";
import { saveUniformHeadcount } from "@/features/inventory/services/uniformAdminApi";
import type {
  UniformOverview,
  UniformStoreRow,
  UniformUsage,
} from "@/features/inventory/types/uniforms";
import { parseCount } from "@/features/inventory/utils/uniformForm";
import { TextField } from "@/shared/ui";
import styles from "@/features/inventory/uniforms.module.css";
import tabStyles from "@/features/inventory/inventory-tabs.module.css";

type Props = { copy: UniformCopy; data: UniformOverview; onSaved: () => void };

type HeadcountProps = {
  copy: UniformCopy;
  store: UniformStoreRow;
  onSaved: () => void;
  onError: (message: string) => void;
};

function HeadcountInput({ copy, store, onSaved, onError }: HeadcountProps) {
  const saved = store.headcount === null ? "" : String(store.headcount);
  const [text, setText] = useState(saved);

  async function commit(): Promise<void> {
    if (text.trim() === saved) return;
    const headcount = parseCount(text);
    if (headcount === undefined) {
      onError(copy.invalid);
      return;
    }
    try {
      await saveUniformHeadcount({ restaurantId: store.restaurantId, headcount });
      onError("");
      onSaved();
    } catch {
      onError(copy.saveError);
    }
  }

  return (
    <TextField
      className={styles.numberInput}
      inputMode="numeric"
      aria-label={`${store.name} ${copy.headcount}`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}

function UsageCell({ copy, usage }: { copy: UniformCopy; usage: UniformUsage }) {
  if (usage.quota === null) {
    return <span className={tabStyles.productSub}>{copy.usedOnly(usage.used)}</span>;
  }
  const over = usage.used - usage.quota;
  return (
    <span className={tabStyles.productName}>
      <span className={over > 0 ? tabStyles.negative : undefined}>
        {over > 0 ? copy.exceeded(over) : copy.remaining(usage.remaining ?? 0)}
      </span>
      <span className={tabStyles.productSub}>{copy.usedOfQuota(usage.used, usage.quota)}</span>
    </span>
  );
}

export default function UniformStoreTable({ copy, data, onSaved }: Props) {
  const [error, setError] = useState("");

  return (
    <div>
      <h2 className={tabStyles.sectionTitle}>{copy.storesTitle}</h2>
      <p className={tabStyles.hint}>{copy.storesHint(data.year)}</p>
      {error ? <p className={tabStyles.formError}>{error}</p> : null}
      <div className={tabStyles.tableWrap}>
        <table className={tabStyles.table}>
          <thead>
            <tr>
              <th>{copy.store}</th>
              <th>{copy.headcount}</th>
              {data.items.map((item) => (
                <th key={item.id}>
                  {item.nameZh} · {item.nameFr}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.stores.map((store) => (
              <tr key={store.restaurantId}>
                <th scope="row">{store.name}</th>
                <td>
                  <HeadcountInput copy={copy} store={store} onSaved={onSaved} onError={setError} />
                </td>
                {store.usage.map((usage) => (
                  <td key={usage.itemId}>
                    <UsageCell copy={copy} usage={usage} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
