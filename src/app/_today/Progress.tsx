"use client";

import { Ball, Ring } from "@/components/Ball";
import { useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";
import styles from "./today.module.css";

/** One ball for each match of the day. They fill from the left as the fan picks. The header has the count in words. */
export function Progress({ eight }: { eight: BoardMatch[] }) {
  const { picks } = useTakes();
  const picked = eight.filter((m) => picks[m.id]).length;
  return (
    <p className={styles.progress} aria-live="polite">
      <span className={styles.balls} aria-hidden="true">
        {eight.map((m, i) => (i < picked ? <Ball key={m.id} size={22} drop /> : <Ring key={m.id} size={22} />))}
      </span>
      <span className="srOnly">
        {picked} of {eight.length} picked
      </span>
    </p>
  );
}
