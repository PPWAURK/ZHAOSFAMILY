import styles from "./charts.module.css";

export type LegendItem = { key: string; label: string; color: string };

type LegendProps = {
  items: LegendItem[];
  /** When set, items render as toggle chips and report clicks. */
  active?: ReadonlySet<string>;
  onToggle?: (key: string) => void;
};

export default function Legend({ items, active, onToggle }: LegendProps) {
  return (
    <ul className={styles.legend}>
      {items.map((item) => {
        const isOn = !active || active.has(item.key);
        const content = (
          <>
            <span
              className={styles.legendSwatch}
              style={{ background: isOn ? item.color : undefined }}
            />
            {item.label}
          </>
        );
        return (
          <li key={item.key}>
            {onToggle ? (
              <button
                type="button"
                className={`${styles.legendChip} ${isOn ? styles.legendChipOn : ""}`}
                aria-pressed={isOn}
                onClick={() => onToggle(item.key)}
              >
                {content}
              </button>
            ) : (
              <span className={styles.legendItem}>{content}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
