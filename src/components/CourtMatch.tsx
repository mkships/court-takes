"use client";

import Image from "next/image";
import { photoOf } from "@/lib/photos";
import { chanceOf, pointsFor } from "@/lib/scoring";
import { togglePick, useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, Side, Surface } from "@/lib/types";
import { Ball } from "./Ball";
import styles from "./CourtMatch.module.css";

/** The match as a court seen from above, a player behind each baseline. Tap a side to pick it. */
export function CourtMatch({ match, surface = "hard", photos }: { match: BoardMatch; surface?: Surface; photos: boolean }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const half = (side: Side) => {
    const player = match[side];
    const chance = chanceOf(match, side);
    const picked = pick === side;
    return (
      <button type="button" className={styles.half} data-side={side} aria-pressed={picked} onClick={() => togglePick(match, side)}>
        {photos && <span className={styles.photo}>{photoOf(player.id) && <Image src={`/players/${player.id}-large.jpg`} alt="" fill sizes="240px" preload />}</span>}
        <span className={styles.ground}>
          <span className={styles.lines} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          {photos ? (
            <>
              <span className={styles.name}>
                <small>{player.name.replace(player.short, "").trim()}</small>
                <b>{player.short}</b>
              </span>
              <span className={styles.chance}>
                <b>{chance}%</b>
                <small>{pointsFor(chance)} points</small>
              </span>
              {picked && (
                <span className={styles.ball}>
                  <Ball size={40} drop={wasJustPicked(match.id)} />
                </span>
              )}
            </>
          ) : (
            <span className={styles.label}>
              {picked && <Ball size={26} drop={wasJustPicked(match.id)} />}
              {picked ? "You picked" : "Pick"} {player.short}
            </span>
          )}
        </span>
      </button>
    );
  };
  return (
    <div className={styles.court} data-surface={surface} data-photos={photos || undefined}>
      {half("a")}
      <span className={styles.net} aria-hidden="true" />
      {half("b")}
    </div>
  );
}
