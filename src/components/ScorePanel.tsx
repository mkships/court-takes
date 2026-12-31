import type { ReactNode } from "react";
import styles from "./ScorePanel.module.css";

export interface Half {
  label: string;
  figure: string;
  detail: string;
  /** The fan's own figure, in blue. */
  mine?: boolean;
}

/** Two figures facing each other in one panel, the leader in bold. `action` is a button beside the last line. */
export function ScorePanel({ label, left, right, leftAhead, line, detail, action }: { label: string; left: Half; right: Half; leftAhead: boolean; line: ReactNode; detail?: ReactNode; action?: ReactNode }) {
  return (
    <section aria-label={label} className={styles.panel}>
      <div className={styles.halves}>
        <Side half={left} ahead={leftAhead} />
        <Side half={right} />
      </div>
      <div className={styles.foot}>
        <p className={styles.line}>
          <strong>{line}</strong>
          {detail && <span>{detail}</span>}
        </p>
        {action}
      </div>
    </section>
  );
}

function Side({ half, ahead }: { half: Half; ahead?: boolean }) {
  return (
    <div className={styles.half} data-ahead={ahead ? "" : undefined} data-mine={half.mine || undefined}>
      <div className={styles.box}>
        <span className={styles.label}>{half.label}</span>
        <span className={`figures ${styles.figure}`} data-long={half.figure.length > 2 ? "" : undefined}>
          {half.figure}
        </span>
        <span className={styles.detail}>{half.detail}</span>
      </div>
    </div>
  );
}
