import styles from "./Ball.module.css";

/** Short hairs of felt, the same on every ball: an angle and a distance from the middle, spread evenly. */
const FELT = Array.from({ length: 120 }, (_, i) => {
  const turn = i * 2.4;
  const far = 10 * Math.sqrt((i + 0.5) / 120);
  const x = 11 + far * Math.cos(turn);
  const y = 11 + far * Math.sin(turn);
  return `M${x.toFixed(1)} ${y.toFixed(1)}l${(0.4 * Math.cos(turn * 3)).toFixed(2)} ${(0.4 * Math.sin(turn * 3)).toFixed(2)}`;
}).join("");

/** Marks a pick, a followed player or a day with picks. Say it in words too. It drops when the pick has just been made. */
export function Ball({ size, drop = false }: { size: number; drop?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 22 22" className={drop ? `${styles.ball} ${styles.drop}` : styles.ball}>
      <circle cx="11" cy="11" r="11" />
      <path className={styles.shade} d="M20.2 5a11 11 0 0 1-15.2 15.2A13.5 13.5 0 0 0 20.2 5z" />
      {size >= 30 && <path className={styles.felt} d={FELT} />}
      <path className={styles.seam} d="M4.6 2.6C8.2 7 8.2 15 4.6 19.4M17.4 2.6C13.8 7 13.8 15 17.4 19.4" />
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
