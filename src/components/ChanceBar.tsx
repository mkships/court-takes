import styles from "./ChanceBar.module.css";

/** Two players' win chances as one thin line, the favourite's part in navy. Print the numbers beside it. */
export function ChanceBar({ a }: { a: number }) {
  return (
    <div className={styles.bar} aria-hidden="true">
      <i data-favourite={a >= 50 || undefined} style={{ flexGrow: a }} />
      <i data-favourite={a <= 50 || undefined} style={{ flexGrow: 100 - a }} />
    </div>
  );
}
