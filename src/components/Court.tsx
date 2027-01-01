"use client";

import { splitName } from "@/lib/format";
import { chanceOf, pointsFor, settle } from "@/lib/scoring";
import { togglePick, useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchState, Side, Surface } from "@/lib/types";
import { Ball, Ring } from "./Ball";
import styles from "./Court.module.css";
import { Flag } from "./Flag";
import { Mark } from "./Mark";
import { PlayerPhoto } from "./PlayerPhoto";

/** Names break at spaces and hyphens only, so the longest part decides the size. */
const sizeOf = (name: string) => {
  const longest = Math.max(...name.split(/[ -]/).map((part) => part.length));
  return longest > 12 ? "small" : longest > 8 ? "medium" : undefined;
};

/** The two numbers a fan weighs up before a pick. Each is left out for both players when we don't have it. */
const factsOf = ({ rankA, rankB, winsA, winsB }: BoardMatch, side: Side) => {
  const facts: { label: string; value: number | string }[] = [];
  if (rankA || rankB) facts.push({ label: "Ranking", value: (side === "a" ? rankA : rankB) ?? "None" });
  if (winsA !== undefined && winsB !== undefined) facts.push({ label: "H2H wins", value: side === "a" ? winsA : winsB });
  return facts;
};

/**
 * A match on one court seen from above, in the colour of its surface. Each player stands in their backcourt, with their
 * ranking and head-to-head wins, their name in one service box and their chance in the other. Tap a side to pick it, and a ball drops there.
 */
export function Court({ match, surface, state }: { match: BoardMatch; surface: Surface; state: MatchState }) {
  const pick = useTakes().picks[match.id] as Side | undefined;

  const half = (side: Side) => {
    const player = match[side];
    const chance = chanceOf(match, side);
    const points = pointsFor(chance);
    const picked = pick === side;
    const [first, last] = splitName(player);
    const facts = factsOf(match, side);
    const { outcome } = match;
    // Nobody played a walkover. The line under the court says what happened.
    const ended = state === "over" && outcome && outcome.kind !== "walkover" && (outcome.winner === side ? "Won" : "Lost");
    return (
      <button
        type="button"
        className={styles.half}
        data-side={side}
        data-lost={(state === "over" && match.outcome && match.outcome.winner !== side) || undefined}
        aria-label={`${state === "open" ? "Pick " : ""}${player.name}, ${chance}%, ${points} points${facts.map(({ label, value }) => `, ${label} ${value}`).join("")}${ended ? `, ${ended.toLowerCase()}` : ""}`}
        aria-pressed={picked}
        disabled={state !== "open"}
        onClick={() => togglePick(match, side)}
      >
        <span className={styles.lines}>
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <PlayerPhoto player={player} size={128} className={styles.photo} />
        {facts.length > 0 && (
          <span className={styles.facts}>
            {facts.map(({ label, value }) => (
              <span key={label}>
                <b>{value}</b> {label}
              </span>
            ))}
          </span>
        )}
        <span className={styles.name} data-size={sizeOf(last)} data-long={last.length > 12 || undefined}>
          <small>
            <Flag country={player.country} width={24} />
            <span>
              {first} {player.seed && `(${player.seed})`}
            </span>
          </small>
          <b>{last}</b>
        </span>
        <span className={styles.chance}>
          <b>{chance}%</b>
          <small>{points} points</small>
        </span>
        <span className={styles.mark}>
          {picked ? state === "over" ? <Mark result={settle(match, side).result} size={38} /> : <Ball size={38} drop={wasJustPicked(match.id)} /> : ended ? <b>{ended}</b> : <Ring size={38} hidden={state !== "open"} />}
        </span>
      </button>
    );
  };

  return (
    <div className={styles.frame} data-surface={surface}>
      <div className={styles.court}>
        {half("a")}
        <span className={styles.net} />
        {half("b")}
      </div>
    </div>
  );
}
