import styles from "./Compare.module.css";

export interface CompareRow {
  label: string;
  a: string | number;
  b: string | number;
  /** The side to stress. Leave it out to stress both. */
  better?: "a" | "b" | null;
}

/** Two players' numbers facing each other, with what they measure in the middle. `names` shows whose is whose, where nothing above it does. */
export function Compare({ a, b, rows, names }: { a: string; b: string; rows: CompareRow[]; names?: boolean }) {
  return (
    <table className={styles.compare}>
      <thead className={names ? undefined : "srOnly"}>
        <tr>
          <th scope="col">{a}</th>
          <th scope="col"><span className="srOnly">Compared</span></th>
          <th scope="col">{b}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <td data-behind={row.better === "b" || undefined}>{row.a}</td>
            <th scope="row">{row.label}</th>
            <td data-behind={row.better === "a" || undefined}>{row.b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
