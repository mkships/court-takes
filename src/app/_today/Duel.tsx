"use client";

import { Ball, Mark } from "@/components/Ball";
import { NetBar } from "@/components/NetBar";
import { chanceOf, settle } from "@/lib/scoring";
import { togglePick, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, Side } from "@/lib/types";
import styles from "./today.module.css";

/** Two players facing each other across the net. Tap one to pick. */
export function Duel({ match, pick, settled }: { match: BoardMatch; pick?: Side; settled: boolean }) {
  const half = (side: Side) => {
    const player = match[side];
    const chance = chanceOf(match, side);
    const picked = pick === side;
    const result = settled && picked ? settle(match, side).result : undefined;
    return (
      <button
        type="button"
        className={styles.pick}
        data-side={side}
        aria-pressed={picked}
        disabled={settled}
        data-lost={(settled && match.outcome && match.outcome.winner !== side) || undefined}
        onClick={() => togglePick(match.id, side)}
      >
        <span className={styles.pickWho}>
          <span className={`figures ${styles.pickName}`} data-long={player.short.length > 12 || undefined}>
            {player.short}
          </span>
          <span className={styles.pickMeta}>{[player.seed && `(${player.seed})`, player.country].filter(Boolean).join(" ")}</span>
        </span>
        {picked && (result === "right" || result === "wrong" ? <Mark right={result === "right"} size={20} /> : <Ball size={20} drop={wasJustPicked(match.id)} />)}
        <span className={`figures ${styles.pickChance}`}>{chance}%</span>
      </button>
    );
  };
  return (
    <div className={styles.duel} role="group" aria-label={`${match.a.name} against ${match.b.name}`}>
      {half("a")}
      {half("b")}
      <NetBar chanceA={match.chanceA} />
    </div>
  );
}
