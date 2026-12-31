"use client";

import { Ball, Ring } from "@/components/Ball";
import { useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";
import styles from "./today.module.css";

export function Balls({ eight, picked }: { eight: BoardMatch[]; picked: number }) {
  return (
    <span className={styles.balls} aria-hidden="true">
      {eight.map((m, i) => (i < picked ? <Ball key={m.id} size={22} drop /> : <Ring key={m.id} size={22} />))}
    </span>
  );
}

/** One ball for each match of the day. They fill from the left as the fan picks. */
export function Progress({ eight }: { eight: BoardMatch[] }) {
  const { picks } = useTakes();
  const picked = eight.filter((m) => picks[m.id]).length;
  return (
    <p className={styles.progress} aria-live="polite">
      <span>
        {picked} of {eight.length} picked
      </span>
      <Balls eight={eight} picked={picked} />
    </p>
  );
}
