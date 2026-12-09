"use client";

import type { UniformCopy } from "@/features/inventory/constants/uniform-copy";
import type { UniformProduct, UniformRuleItem } from "@/features/inventory/types/uniforms";
import type { RulesDraft } from "@/features/inventory/utils/uniformForm";
import { Select, TextField } from "@/shared/ui";
import styles from "@/features/inventory/uniforms.module.css";
import tabStyles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: UniformCopy;
  item: UniformRuleItem;
  draft: RulesDraft["items"][number];
  products: UniformProduct[];
  /** Products already linked to any kind. */
  linked: Set<string>;
  onChange: (next: RulesDraft["items"][number]) => void;
};

function productLabel(product: UniformProduct): string {
  return [product.nameCn, product.unit].filter(Boolean).join(" · ");
}

export default function UniformRuleRow(props: Props) {
  const { copy, item, draft, products, linked, onChange } = props;
  const own = products.filter((product) => draft.productIds.includes(product.id));
  const free = products.filter((product) => !linked.has(product.id));
  const hasNoPrice = own.some((product) => product.unitPriceHt <= 0);

  return (
    <tr>
      <th scope="row">
        <span className={tabStyles.productName}>
          {item.nameZh}
          <span className={tabStyles.productSub}>{item.nameFr}</span>
        </span>
      </th>
      <td>
        <TextField
          className={styles.numberInput}
          inputMode="numeric"
          aria-label={`${item.nameZh} ${copy.perPerson}`}
          placeholder={copy.unlimited}
          value={draft.perPerson}
          onChange={(e) => onChange({ ...draft, perPerson: e.target.value })}
        />
      </td>
      <td>
        <div className={styles.chips}>
          {own.map((product) => (
            <button
              key={product.id}
              type="button"
              className={styles.chip}
              aria-label={copy.removeProduct(productLabel(product))}
              onClick={() =>
                onChange({
                  ...draft,
                  productIds: draft.productIds.filter((id) => id !== product.id),
                })
              }
            >
              {productLabel(product)} · {product.unitPriceHt.toFixed(2)} € ×
            </button>
          ))}
          <Select
            className={styles.addProduct}
            aria-label={`${item.nameZh} ${copy.products}`}
            value=""
            onChange={(productId) =>
              onChange({ ...draft, productIds: [...draft.productIds, productId] })
            }
          >
            <option value="" disabled>
              {copy.addProduct}
            </option>
            {free.map((product) => (
              <option key={product.id} value={product.id}>
                {productLabel(product)}
              </option>
            ))}
          </Select>
        </div>
        {hasNoPrice ? (
          <p className={styles.warning}>
            {copy.noPrice} · <a href="/dashboard/suppliers">{copy.priceLink}</a>
          </p>
        ) : null}
      </td>
    </tr>
  );
}
