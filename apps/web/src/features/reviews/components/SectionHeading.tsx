import styles from "../reviews.module.css";

type SectionHeadingProps = { index: string; title: string; hint?: string };

/** Full-width divider between chart groups: red index, serif title, hairline. */
export default function SectionHeading({ index, title, hint }: SectionHeadingProps) {
  return (
    <div className={styles.sectionHeading}>
      <span className={styles.sectionIndex}>{index}</span>
      <h2 className={styles.sectionHeadingTitle}>{title}</h2>
      {hint ? <p className={styles.sectionHeadingHint}>{hint}</p> : null}
    </div>
  );
}
