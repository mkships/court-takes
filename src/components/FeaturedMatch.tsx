"use client";

import Link from "next/link";
import { settle } from "@/lib/scoring";
import { resultText, settledNote, takeNote } from "@/lib/take-text";
import { useTakes } from "@/lib/takes";
import type { BoardMatch, MatchState, Side, Surface } from "@/lib/types";
import { Ball } from "./Ball";
import { Compare, type CompareRow } from "./Compare";
import { Court } from "./Court";
import styles from "./FeaturedMatch.module.css";
import { Mark } from "./Mark";
import { MatchPlace } from "./MatchPlace";
import { PickProblem } from "./PickProblem";
import { PickReason } from "./PickReason";

/** One match as a court to pick on, with its reason and its numbers. Use it once on a page. `preview` links to the match's own page. */
export function FeaturedMatch({ match, surface, title, detail, state, preview }: { match: BoardMatch; surface: Surface; title: string; detail: string; state: MatchState; preview?: boolean }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const { a, b } = match;

  const rows: CompareRow[] = [];
  if (match.rankA || match.rankB) rows.push({ label: "World ranking", a: match.rankA ?? "None", b: match.rankB ?? "None" });
  if (match.winsA !== undefined && match.winsB !== undefined) rows.push({ label: "Wins against each other", a: match.winsA, b: match.winsB });

  return (
    <section aria-label={title}>
      <div className={styles.head}>
        <h2>{title}</h2>
        <span>{detail}</span>
      </div>
      <MatchPlace match={match} state={state} />
      <Court match={match} surface={surface} state={state} />
      <div className={styles.after}>
        {state === "open" ? (
          <p className={styles.note} aria-live="polite">
            {pick ? takeNote(match, pick) : "Tap a side of the court to pick."}
          </p>
        ) : (
          <p className={styles.note}>
            {pick && state === "over" ? <Mark result={settle(match, pick).result} /> : pick && <Ball size={22} />}
            <span>{pick ? `You picked ${match[pick].short}. ${state === "over" ? settledNote(match, pick) : "Picks are locked."}` : state === "over" ? "You didn’t pick this one." : "Picks are locked."}</span>
          </p>
        )}
        <PickReason match={match} locked={state !== "open"} />
        <PickProblem matchId={match.id} />
      </div>
      <p className={styles.why}>
        {state === "over" ? resultText(match) : match.why}
        {preview && <Link href={`/match/${match.id}`}>Match preview</Link>}
      </p>
      {rows.length > 0 && <Compare a={a.short} b={b.short} rows={rows} />}
    </section>
  );
}
