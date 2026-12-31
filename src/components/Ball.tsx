import styles from "./Ball.module.css";

/** Marks a pick, a followed player or a day with picks. Say it in words too. It drops when the pick has just been made. */
export function Ball({ size, drop = false }: { size: number; drop?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 22 22" className={drop ? `${styles.ball} ${styles.drop}` : styles.ball}>
      <circle cx="11" cy="11" r="11" />
      <path d="M4.6 2.6C8.2 7 8.2 15 4.6 19.4M17.4 2.6C13.8 7 13.8 15 17.4 19.4" />
    </svg>
  );
}

/** Where a ball would go. `hidden` keeps its space once picks are locked. */
export function Ring({ size, hidden = false }: { size: number; hidden?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 22 22" className={styles.ring}>
      {!hidden && <circle cx="11" cy="11" r="10" />}
    </svg>
  );
}
