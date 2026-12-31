"use client";

import { chanceOf, settle } from "@/lib/scoring";
import { togglePick, wasJustPicked } from "@/lib/takes";
import type { MatchState } from "@/lib/today-state";
import type { BoardMatch, Side } from "@/lib/types";
import { Ball, Ring } from "./Ball";
import { Mark } from "./Mark";
import styles from "./PickRow.module.css";
import { PlayerRow } from "./PlayerRow";

/** Both players of a match as pick buttons. Tap a player to pick them, and again to take it back. */
export function PickRows({ match, pick, state }: { match: BoardMatch; pick?: Side; state: MatchState }) {
  const outcome = state === "over" ? match.outcome : undefined;
  return (
    <div role="group" aria-label={`${match.a.name} against ${match.b.name}`}>
      {(["a", "b"] as const).map((side) => {
        const picked = pick === side;
        const chance = chanceOf(match, side);
        const result = picked && outcome ? settle(match, side).result : undefined;
        return (
          <button key={side} type="button" className={styles.pick} aria-pressed={picked} disabled={state !== "open"} onClick={() => togglePick(match, side)}>
            <PlayerRow
              player={match[side]}
              mark={result ? <Mark result={result} /> : picked ? <Ball size={22} drop={wasJustPicked(match.id)} /> : <Ring size={22} hidden={state !== "open"} />}
              value={`${chance}%`}
              strong={chance >= 50}
              mine={picked}
              lost={outcome && outcome.winner !== side}
            />
          </button>
        );
      })}
    </div>
  );
}
