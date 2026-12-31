import type { Line } from "@/lib/players/lines";
import styles from "./ArguingPoints.module.css";

/** Claims worth arguing about, each with its numbers. */
export function ArguingPoints({ lines, className }: { lines: Line[]; className?: string }) {
  if (!lines.length) return null;
  return (
    <section aria-labelledby="arguing" className={className}>
      <h2 id="arguing">Worth arguing about</h2>
      <ul className={styles.lines}>
        {lines.map((line) => (
          <li key={line.claim}>
            <strong>{line.claim}</strong>
            <p>{line.proof}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
