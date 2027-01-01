"use client";

import { Ball, Ring } from "@/components/Ball";
import { Mark } from "@/components/Mark";
import { wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchState, Side } from "@/lib/types";
import styles from "./today.module.css";

/** One ball for each match, in order. It fills when the match has a pick, turns into a dash when the match closed without one, and takes the fan to it. */
export function Meter({ eight, picks, state, at, onGo }: { eight: BoardMatch[]; picks: Record<string, Side>; state: (match: BoardMatch) => MatchState; at: number; onGo: (to: number) => void }) {
  const picked = eight.filter((m) => picks[m.id]).length;
  return (
    <div className={styles.meter}>
      <div className={styles.balls}>
        {eight.map((m, i) => (
          <button key={m.id} type="button" aria-current={i === at || undefined} aria-label={`Match ${i + 1}, ${m.a.short} against ${m.b.short}${picks[m.id] ? `: you picked ${m[picks[m.id]].short}` : state(m) === "open" ? "" : ": closed without a pick"}`} onClick={() => onGo(i)}>
            {picks[m.id] ? <Ball size={22} drop={wasJustPicked(m.id)} /> : state(m) === "open" ? <Ring size={22} /> : <Mark result={undefined} />}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {picked} of {eight.length}
        <span> picked</span>
      </p>
    </div>
  );
}
