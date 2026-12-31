"use client";

import { chanceOf, pointsFor, settle } from "@/lib/scoring";
import { resultText, settledNote, takeNote } from "@/lib/take-text";
import { togglePick, useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchPlayer, MatchState, Side, Surface } from "@/lib/types";
import { Ball } from "./Ball";
import { ChanceBar } from "./ChanceBar";
import { Compare, type CompareRow } from "./Compare";
import styles from "./FeaturedMatch.module.css";
import { CourtMatch } from "./CourtMatch";
import { Mark } from "./Mark";
import { MatchPlace } from "./MatchPlace";
import { PickProblem } from "./PickProblem";
import { PickReason } from "./PickReason";
import { PhotoPair } from "./PlayerPhoto";

/** "Lorenzo" and "Musetti". A name that doesn't end with its short form stays whole. */
const split = ({ name, short }: MatchPlayer) => (name.endsWith(short) ? [name.slice(0, -short.length).trim(), short] : ["", name]);

/** One match with big photos, its numbers and a pick button for each player. Use it once on a page. */
export function FeaturedMatch({ match, title, detail, state, court, surface }: { match: BoardMatch; title: string; detail: string; state: MatchState; court?: "whole" | "buttons"; surface?: Surface }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const { a, b, chanceA } = match;

  const rows: CompareRow[] = [];
  if (match.rankA || match.rankB) rows.push({ label: "World ranking", a: match.rankA ?? "None", b: match.rankB ?? "None" });
  if (match.winsA !== undefined && match.winsB !== undefined) rows.push({ label: "Wins against each other", a: match.winsA, b: match.winsB });
  if (court !== "whole") rows.push({ label: "Points if right", a: pointsFor(chanceA), b: pointsFor(100 - chanceA) });

  const name = (side: Side) => {
    const [first, last] = split(match[side]);
    return (
      <div className={styles.name} data-side={side}>
        <span>{first || " "}</span>
        <h3>{last}</h3>
      </div>
    );
  };
  const chance = (side: Side) => (
    <span className={styles.chance} data-side={side} data-favourite={chanceOf(match, side) >= 50 || undefined}>
      {chanceOf(match, side)}%
    </span>
  );

  return (
    <section aria-label={title}>
      <div className={styles.head}>
        <h2>{title}</h2>
        <span>{detail}</span>
      </div>
      <MatchPlace match={match} state={state} />
      {court === "whole" ? <CourtMatch match={match} surface={surface} photos /> : <>
      <PhotoPair players={[a, b]} />
      <div className={styles.versus}>
        {name("a")}
        {chance("a")}
        {chance("b")}
        {name("b")}
      </div>
      <ChanceBar a={chanceA} />
      </>}
      <p className={styles.why}>{state === "over" ? resultText(match) : match.why}</p>
      <Compare a={a.short} b={b.short} rows={rows} />
      {court === "whole" ? null : court === "buttons" ? <div style={{ marginTop: 20 }}><CourtMatch match={match} surface={surface} photos={false} /></div> : state === "open" ? (
        <div className={styles.buttons}>
          {(["a", "b"] as const).map((side) => (
            <button key={side} type="button" aria-pressed={pick === side} onClick={() => togglePick(match, side)}>
              {pick === side && <Ball size={20} drop={wasJustPicked(match.id)} />}
              <span>
                {pick === side ? "You picked" : "Pick"} {match[side].short}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className={styles.locked}>
          {pick && state === "over" ? <Mark result={settle(match, pick).result} /> : pick && <Ball size={22} />}
          <span>{pick ? `You picked ${match[pick].short}. ${state === "over" ? settledNote(match, pick) : "Picks are locked."}` : state === "over" ? "You didn’t pick this one." : "Picks are locked."}</span>
        </p>
      )}
      <div className={styles.after}>
        <p className={styles.note} aria-live="polite">
          {state === "open" && pick && takeNote(match, pick)}
        </p>
        <PickReason match={match} locked={state !== "open"} />
        <PickProblem matchId={match.id} />
      </div>
    </section>
  );
}
