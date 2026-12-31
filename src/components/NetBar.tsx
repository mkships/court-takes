import styles from "./NetBar.module.css";

/** A match's win chance as a strip of court. The net stands where the model puts it. */
export function NetBar({ chanceA }: { chanceA: number }) {
  return (
    <span className={styles.bar} aria-hidden="true">
      <i style={{ width: `${chanceA}%` }} data-favourite={chanceA >= 50 || undefined} />
      <b />
      <i style={{ flex: 1 }} data-favourite={chanceA <= 50 || undefined} />
    </span>
  );
}
