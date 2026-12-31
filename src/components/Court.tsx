"use client";

import type { CSSProperties } from "react";
import { chanceOf, pointsFor, settle } from "@/lib/scoring";
import { resultText, settledNote, takeNote } from "@/lib/take-text";
import { togglePick, useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, Side } from "@/lib/types";
import { Ball, Mark } from "./Ball";
import styles from "./Court.module.css";

/**
 * One match drawn as a court, a player on each side of the net. The net stands where the
 * model puts it: a 56% favourite gets 56% of the court. Tap a side to pick it. `settled`
 * shows the result and locks the picks.
 */
export function Court({ match, title, detail, settled = false }: { match: BoardMatch; title: string; detail: string; settled?: boolean }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const result = settled && pick ? settle(match, pick).result : undefined;

  const half = (side: Side) => {
    const player = match[side];
    const picked = pick === side;
    const chance = chanceOf(match, side);
    const lost = settled && match.outcome && match.outcome.winner !== side;
    return (
      <button
        type="button"
        className={`${styles.half} ${styles[side]}`}
        style={{ flexGrow: chance, "--letters": player.short.length } as CSSProperties}
        aria-pressed={picked}
        disabled={settled}
        data-lost={lost || undefined}
        onClick={() => togglePick(match.id, side)}
      >
        <span className={styles.lines} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className={styles.who}>
          <span className={`figures ${styles.name}`}>{player.short}</span>
          {picked && (result === "right" || result === "wrong" ? <Mark right={result === "right"} size={28} /> : <Ball size={30} drop={wasJustPicked(match.id)} />)}
        </span>
        <span className={styles.odds}>
          <span className={`figures ${styles.chance}`}>{chance}%</span>
          <span className={styles.meta}>
            {[player.seed && `(${player.seed})`, player.country].filter(Boolean).join(" ")}
            <span>{pointsFor(chance)} points</span>
          </span>
        </span>
      </button>
    );
  };

  return (
    <section aria-label={title} className={styles.surround}>
      <div className={styles.top}>
        <h2>{title}</h2>
        <span>{detail}</span>
      </div>
      <div className={styles.court} style={{ "--net": `${match.chanceA}%` } as CSSProperties}>
        {half("a")}
        <span className={styles.net} aria-hidden="true" />
        {half("b")}
      </div>
      <div className={styles.foot}>
        <span>{match.why}</span>
        <strong aria-live="polite">
          {settled ? `${resultText(match)} ${settledNote(match, pick)}` : pick ? takeNote(match, pick) : "Tap a side of the court to pick."}
        </strong>
      </div>
    </section>
  );
}
