import styles from "./Scoreline.module.css";

/** Two figures on either side of a net. For the fan's place, points and streak. */
export function Scoreline({ left, right }: { left: { figure: string; label: string }; right: { figure: string; label: string } }) {
  return (
    <dl className={styles.court}>
      {[left, right].map(({ figure, label }) => (
        <div key={label} className={styles.half}>
          <dt>{label}</dt>
          <dd className="figures">{figure}</dd>
        </div>
      ))}
    </dl>
  );
}
