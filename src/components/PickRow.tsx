"use client";

import { chanceOf, settle } from "@/lib/scoring";
import { togglePick, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchState, Side } from "@/lib/types";
import { Ball, Ring } from "./Ball";
import { Mark } from "./Mark";
import styles from "./PickRow.module.css";
import { PlayerRow, type PlayerStat } from "./PlayerRow";

/** Above wide columns there is room for the whole word. */
const HEADINGS: Record<string, string> = { Rank: "Ranking", H2H: "Head-to-head" };

/** Both players of a match as pick buttons. Tap a player to pick them, and again to take it back. Their rankings and wins against each other stand beside them. */
export function PickRows({ match, pick, state }: { match: BoardMatch; pick?: Side; state: MatchState }) {
  const { rankA, rankB, winsA, winsB } = match;
  const stats: Record<Side, PlayerStat[]> = { a: [], b: [] };
  const add = (label: string, a: PlayerStat["value"], b: PlayerStat["value"]) => {
    stats.a.push({ label, value: a });
    stats.b.push({ label, value: b });
  };
  if (rankA || rankB) add("Rank", rankA ?? "–", rankB ?? "–");
  if (winsA !== undefined && winsB !== undefined) add("H2H", winsA, winsB);
  const outcome = state === "over" ? match.outcome : undefined;
  return (
    <div role="group" aria-label={`${match.a.name} against ${match.b.name}`}>
      {stats.a.length > 0 && (
        <p className={styles.columns} aria-hidden="true">
          {stats.a.map(({ label }) => (
            <span key={label}>
              <i>{label}</i>
              <b>{HEADINGS[label]}</b>
            </span>
          ))}
          <span>Win chance</span>
        </p>
      )}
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
              stats={stats[side]}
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
