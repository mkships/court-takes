import styles from "./Compare.module.css";

export interface CompareRow {
  label: string;
  a: string | number;
  b: string | number;
}

/** Two players' numbers facing each other, with what they measure in the middle. */
export function Compare({ a, b, rows }: { a: string; b: string; rows: CompareRow[] }) {
  return (
    <table className={styles.compare}>
      <thead className="srOnly">
        <tr>
          <th scope="col">{a}</th>
          <th scope="col">Compared</th>
          <th scope="col">{b}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <td>{row.a}</td>
            <th scope="row">{row.label}</th>
            <td>{row.b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
