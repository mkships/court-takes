"use client";

import Image from "next/image";
import { photoOf } from "@/lib/photos";
import { chanceOf, pointsFor, settle } from "@/lib/scoring";
import { togglePick, useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchPlayer, MatchState, Side, Surface } from "@/lib/types";
import { Ball } from "./Ball";
import styles from "./Court.module.css";
import { Mark } from "./Mark";
import { initials } from "./PlayerPhoto";

/** "Lorenzo" and "Musetti". A name that doesn't end with its short form stays whole. */
const split = ({ name, short }: MatchPlayer) => (name.endsWith(short) ? [name.slice(0, -short.length).trim(), short] : ["", name]);

/** Names break at spaces and hyphens only, so the longest part decides the size. */
const sizeOf = (name: string) => {
  const longest = Math.max(...name.split(/[ -]/).map((part) => part.length));
  return longest > 12 ? "small" : longest > 8 ? "medium" : undefined;
};

/** A match as a court seen from above, in the colour of its surface, with a player behind each baseline. Tap a side to pick it. */
export function Court({ match, surface, state }: { match: BoardMatch; surface: Surface; state: MatchState }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const photos = Boolean(photoOf(match.a.id) || photoOf(match.b.id));

  const half = (side: Side) => {
    const player = match[side];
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
        onClick={() => togglePick(match.id, side)}
      >
        {photos && (
          <span className={styles.photo}>
            {photoOf(player.id) ? <Image src={`/players/${player.id}-large.jpg`} alt="" fill preload sizes="240px" /> : initials(player.name)}
          </span>
        )}
        <span className={styles.ground}>
          <span className={styles.lines}>
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className={styles.name} data-size={sizeOf(last)}>
            <small>{first}</small>
            <b>{last}</b>
          </span>
          <span className={styles.chance}>
            <b>{chance}%</b>
            <small>{points} points</small>
          </span>
          {picked && (
            <span className={styles.mark}>{state === "over" ? <Mark result={settle(match, side).result} size={40} /> : <Ball size={40} drop={wasJustPicked(match.id)} />}</span>
          )}
        </span>
      </button>
    );
  };

  return (
    <div className={styles.frame} data-surface={surface}>
      <div className={styles.court} data-photos={photos || undefined}>
        {half("a")}
        <span className={styles.net} />
        {half("b")}
      </div>
    </div>
  );
}
