"use client";

import { Ball, Mark } from "@/components/Ball";
import { chanceOf, settle } from "@/lib/scoring";
import { togglePick, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, Side } from "@/lib/types";
import styles from "./today.module.css";

export function PickButton({ match, side, pick, settled }: { match: BoardMatch; side: Side; pick?: Side; settled: boolean }) {
  const player = match[side];
  const chance = chanceOf(match, side);
  const picked = pick === side;
  const result = settled && picked ? settle(match, side).result : undefined;
  return (
    <button
      type="button"
      className={styles.pick}
      aria-pressed={picked}
      disabled={settled}
      data-lost={(settled && match.outcome && match.outcome.winner !== side) || undefined}
      onClick={() => togglePick(match.id, side)}
    >
      <span className={styles.fill} style={{ width: `${chance}%` }} aria-hidden="true" />
      <span className={styles.pickWho}>
        <span className={`figures ${styles.pickName}`} data-long={player.short.length > 12 || undefined}>
          {player.short}
        </span>
        <span className={styles.pickMeta}>{[player.seed && `(${player.seed})`, player.country].filter(Boolean).join(" ")}</span>
      </span>
      {picked && (result === "right" || result === "wrong" ? <Mark right={result === "right"} size={18} /> : <Ball size={18} drop={wasJustPicked(match.id)} />)}
      <span className={`figures ${styles.pickChance}`} data-favourite={chance > 50 || undefined}>
        {chance}%
      </span>
    </button>
  );
}
