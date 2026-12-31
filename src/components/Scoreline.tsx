import styles from "./Scoreline.module.css";

/** Two figures side by side. For the fan's place, points and streak. `mine` marks them as the fan's own. */
export function Scoreline({ left, right, mine }: { mine?: boolean; left: { figure: string; label: string }; right: { figure: string; label: string } }) {
  return (
    <dl className={styles.pair} data-mine={mine || undefined}>
      {[left, right].map(({ figure, label }) => (
        <div key={label} className={styles.half}>
          <dt>{label}</dt>
          <dd className="figures">{figure}</dd>
        </div>
      ))}
    </dl>
  );
}
