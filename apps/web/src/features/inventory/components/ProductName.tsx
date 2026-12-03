import type { OfficeProduct } from "@/features/inventory/types/bureau";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  product: Pick<OfficeProduct, "nameCn" | "designationFr" | "unit" | "isActive">;
  hiddenTag: string;
};

/** Chinese name, French name and size, plus a tag for office-only items. */
export default function ProductName({ product, hiddenTag }: Props) {
  const sub = [product.designationFr, product.unit].filter(Boolean).join(" · ");
  return (
    <span className={styles.productName}>
      <span>
        {product.nameCn}
        {product.isActive ? null : <span className={styles.hiddenTag}>{hiddenTag}</span>}
      </span>
      {sub ? <span className={styles.productSub}>{sub}</span> : null}
    </span>
  );
}
