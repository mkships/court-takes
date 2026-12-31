"use client";

import Image from "next/image";
import { photoOf } from "@/lib/photos";
import { chanceOf, pointsFor, settle } from "@/lib/scoring";
import { togglePick, useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchPlayer, MatchState, Side, Surface } from "@/lib/types";
import { Ball } from "./Ball";
import styles from "./Court.module.css";
import { Flag } from "./Flag";
import { Mark } from "./Mark";

/** "Lorenzo" and "Musetti". A name that doesn't end with its short form stays whole. */
const split = ({ name, short }: MatchPlayer) => (name.endsWith(short) ? [name.slice(0, -short.length).trim(), short] : ["", name]);

/** Names break at spaces and hyphens only, so the longest part decides the size. */
const sizeOf = (name: string) => {
  const longest = Math.max(...name.split(/[ -]/).map((part) => part.length));
  return longest > 12 ? "small" : longest > 8 ? "medium" : undefined;
};

/** A match on one court seen from above, in the colour of its surface, with both players standing on it. Tap a side to pick it. */
export function Court({ match, surface, state }: { match: BoardMatch; surface: Surface; state: MatchState }) {
  const pick = useTakes().picks[match.id] as Side | undefined;

  const half = (side: Side) => {
    const player = match[side];
    const cutout = photoOf(player.id)?.cutout;
    const chance = chanceOf(match, side);
    const points = pointsFor(chance);
    const picked = pick === side;
    const [first, last] = split(player);
    return (
      <button
        type="button"
        className={styles.half}
        data-side={side}
        data-lost={(state === "over" && match.outcome && match.outcome.winner !== side) || undefined}
        aria-label={`${state === "open" ? "Pick " : ""}${player.name}, ${chance}%, ${points} points`}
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
        {cutout ? (
          <span className={styles.player}>
            <Image src={`/players/${player.id}-cutout.webp`} alt="" fill preload sizes="(max-width: 720px) 170px, 230px" />
          </span>
        ) : (
          player.country && (
            <span className={styles.flag}>
              <Flag country={player.country} width={112} />
            </span>
          )
        )}
        <span className={styles.name} data-size={sizeOf(last)}>
          <small>
            {(cutout || !player.country) && <Flag country={player.country} width={26} />}
            {first}
          </small>
          <b>{last}</b>
        </span>
        <span className={styles.chance}>
          <b>{chance}%</b>
          <small>{points} points</small>
        </span>
        {picked && (
          <span className={styles.mark}>{state === "over" ? <Mark result={settle(match, side).result} size={40} /> : <Ball size={44} drop={wasJustPicked(match.id)} />}</span>
        )}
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
