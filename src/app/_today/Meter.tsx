"use client";

import { Ball, Ring } from "@/components/Ball";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Mark";
import { wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchState, Side } from "@/lib/types";
import styles from "./today.module.css";

const SIZE = 16;

/**
 * Where the fan is in the day: how many picks are made, then one small ball for each match between two plain arrows. A ball fills when its match has a
 * pick, turns into a dash when the match closed without one, and takes the fan to it. After the last match comes the list of picks.
 */
export function Meter({ eight, picks, state, at, onGo }: { eight: BoardMatch[]; picks: Record<string, Side>; state: (match: BoardMatch) => MatchState; at: number; onGo: (to: number) => void }) {
  const picked = eight.filter((m) => picks[m.id]).length;
  const last = eight.length;
  return (
    <div className={styles.meter}>
      <p aria-live="polite">
        {picked} of {last} picked
      </p>
      <div className={styles.pager}>
        <button type="button" className={styles.step} disabled={!at} aria-label="Match before" onClick={() => onGo(at - 1)}>
          <Icon name="back" size={22} />
        </button>
        <div className={styles.balls}>
          {eight.map((m, i) => (
            <button key={m.id} type="button" aria-current={i === at || undefined} aria-label={`Match ${i + 1}, ${m.a.short} against ${m.b.short}${picks[m.id] ? `: you picked ${m[picks[m.id]].short}` : state(m) === "open" ? "" : ": closed without a pick"}`} onClick={() => onGo(i)}>
              {picks[m.id] ? <Ball size={SIZE} drop={wasJustPicked(m.id)} /> : state(m) === "open" ? <Ring size={SIZE} /> : <Mark result={undefined} size={SIZE + 4} />}
            </button>
          ))}
        </div>
        <button type="button" className={styles.step} disabled={at === last} aria-label={at === last - 1 ? "My picks" : "Next match"} onClick={() => onGo(at + 1)}>
          <Icon name="next" size={22} />
        </button>
      </div>
    </div>
  );
}
