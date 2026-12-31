import styles from "./Ball.module.css";

/** Marks a pick, a followed player or a day with picks. Say it in words too. It drops when the pick has just been made. */
export function Ball({ size, drop = false }: { size: number; drop?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={drop ? `${styles.ball} ${styles.drop}` : styles.ball}>
      <circle cx="12" cy="12" r="10.6" />
      <path d="M5 4.4c4.2 4 4.2 11.2 0 15.2M19 4.4c-4.2 4-4.2 11.2 0 15.2" />
    </svg>
  );
}

/** A tick or a cross for a settled pick, so that colour never carries the meaning. */
export function Mark({ right, size }: { right: boolean; size: number }) {
  return (
    <svg role="img" aria-label={right ? "Right" : "Wrong"} width={size} height={size} viewBox="0 0 24 24" className={styles.mark}>
      <path d={right ? "M4 13l5.5 5.5L20 6" : "M6 6l12 12M18 6L6 18"} />
    </svg>
  );
}
