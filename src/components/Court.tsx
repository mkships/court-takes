"use client";

import Link from "next/link";
import { chanceOf, pointsFor, settle } from "@/lib/scoring";
import { resultText, settledNote, takeNote } from "@/lib/take-text";
import { togglePick, useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, Side } from "@/lib/types";
import { Ball, Mark } from "./Ball";
import styles from "./Court.module.css";

/**
 * One match drawn as a court, a player on each side of the net. Tap a side to pick it.
 * `preview` links to its own page. `settled` shows the result and locks the picks.
 */
export function Court({ match, title, detail, preview = false, settled = false }: { match: BoardMatch; title: string; detail: string; preview?: boolean; settled?: boolean }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const result = settled && pick ? settle(match, pick).result : undefined;

  const half = (side: Side) => {
    const player = match[side];
    const picked = pick === side;
    const chance = chanceOf(match, side);
    const lost = settled && match.outcome && match.outcome.winner !== side;
    return (
      <button type="button" className={`${styles.half} ${styles[side]}`} aria-pressed={picked} disabled={settled} data-lost={lost || undefined} onClick={() => togglePick(match.id, side)}>
        <span className={styles.lines} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className={styles.who}>
          <span className={`figures ${styles.name}`} data-long={player.short.length > 11 || undefined} data-medium={player.short.length > 8 || undefined}>
            {player.short}
          </span>
          <span className={styles.meta}>{[player.seed && `(${player.seed})`, player.country].filter(Boolean).join(" ")}</span>
          {picked && (result === "right" || result === "wrong" ? <Mark right={result === "right"} size={24} /> : <Ball size={26} drop={wasJustPicked(match.id)} />)}
        </span>
        <span className={styles.odds}>
          <span className={`figures ${styles.chance}`}>{chance}%</span>
          <span className={styles.worth}>{pointsFor(chance)} points</span>
        </span>
      </button>
    );
  };

  return (
    <section aria-label={title} className={styles.surround}>
      <div className={styles.top}>
        <h2>{title}</h2>
        <span>
          {detail}
          {preview && <Link className={styles.preview} href={`/match/${match.id}`}>Match preview</Link>}
        </span>
      </div>
      <div className={styles.court}>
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
