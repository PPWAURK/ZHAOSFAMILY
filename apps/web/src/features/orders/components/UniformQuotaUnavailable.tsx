import styles from "@/features/orders/uniform-quota.module.css";
import { uniformQuotaUnavailable, type UniformQuotaLanguage } from "@zhao/utils";

export default function UniformQuotaUnavailable({ lang }: { lang: UniformQuotaLanguage }) {
  return <p className={styles.unavailable}>{uniformQuotaUnavailable(lang)}</p>;
}
