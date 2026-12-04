import type { UniformQuotaView } from "@/features/orders/hooks/useUniformQuota";
import { getOrderProductVariants } from "@/features/orders/services/orderCatalogApi";
import type { OrderProduct } from "@/features/orders/types/order";
import styles from "@/features/orders/uniform-quota.module.css";
import { describeUniformProduct, type UniformQuotaLanguage } from "@zhao/utils";

type UniformQuotaNoteProps = {
  quota?: UniformQuotaView;
  product: OrderProduct;
  lang: UniformQuotaLanguage;
  /** Variant keys whose excess is reported; defaults to all of the product. */
  lineKeys?: string[];
};

export default function UniformQuotaNote(props: UniformQuotaNoteProps) {
  const { quota, product, lang } = props;
  if (!quota) return null;
  const keys = props.lineKeys ?? getOrderProductVariants(product).map((variant) => variant.id);
  const note = describeUniformProduct(quota.status, quota.preview, product.id, keys, lang);
  if (!note) return null;

  return (
    <span className={styles.note}>
      <span>{note.summary}</span>
      {note.warning ? <span className={styles.warning}>{note.warning}</span> : null}
    </span>
  );
}
