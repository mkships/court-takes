"use client";

import { Court } from "@/components/Court";
import { sidesOf } from "@/lib/draw/bracket";
import { isHot, pointsAt } from "@/lib/draw/score";
import type { DrawPlace, DrawPlayer } from "@/lib/draw/types";
import { asPercent } from "@/lib/elo";
import { bestOfIn } from "@/lib/titles/chances";
import { Match, shortName } from "./Match";
import type { DrawState } from "./MyDraw";
import { RoundHead, RoundTabs } from "./Rounds";
import styles from "./my-draw.module.css";

/** The quarterfinals and semifinals in two rows, and the final on the court under them. */
export function LastEight({ state, part, round, onRound, onCall, fresh }: { state: DrawState; part: number[][]; round: number; onRound: (round: number) => void; onCall: (match: number, place: number) => void; fresh?: number }) {
  const final = part.at(-1)![0];
  return (
    <>
      <RoundTabs state={state} part={part} round={round} onRound={onRound} />
      <div className={styles.funnel} data-closed={state.closed || undefined}>
        {part.slice(0, -1).map((matches, i) => (
          <div key={i} className={styles.column} data-shown={i === round || undefined}>
            <RoundHead state={state} matches={matches} />
            <ol>
              {matches.map((m) => (
                <li key={m}>
                  <Match state={state} match={m} onCall={onCall} photos />
                </li>
              ))}
            </ol>
          </div>
        ))}
        <div className={`${styles.column} ${styles.final}`} data-shown={round === part.length - 1 || undefined}>
          <RoundHead state={state} matches={[final]} />
          <Final state={state} match={final} onCall={onCall} fresh={fresh === final} />
        </div>
      </div>
    </>
  );
}

/** A qualifier without a name can reach the final too. */
const asPlayer = (p: DrawPlace, place: number): DrawPlayer => (typeof p === "object" ? p : { id: `place-${place}`, name: shortName(p), short: shortName(p), rating: 0 });

function Final({ state, match, onCall, fresh }: { state: DrawState; match: number; onCall: (match: number, place: number) => void; fresh: boolean }) {
  const { draw, places, calls, beats, model, results, closed } = state;
  const [a, b] = sidesOf(places, calls, match);
  if (a === null || b === null) {
    const waits = a ?? b;
    return (
      <div className={styles.waiting} data-surface={draw.surface}>
        <p>{waits === null ? "Your two finalists meet here" : `${shortName(draw.places[waits])} waits for an opponent`}</p>
      </div>
    );
  }
  const winner = results[match];
  const place = { a, b };
  const side = calls[match] === a ? "a" : calls[match] === b ? "b" : undefined;
  // "Won" and "Lost" stand on the court only when both of the fan's finalists got there.
  const [realA, realB] = sidesOf(places, results, match);
  const outcome = winner !== null && realA === a && realB === b ? ({ winner: winner === a ? "a" : "b", kind: "completed", score: "" } as const) : undefined;
  const shown = {
    id: `final-${draw.tour}`, tour: draw.tour, round: "Final", bestOf: bestOfIn(draw.tour, draw.slam), why: "",
    a: asPlayer(draw.places[a], a), b: asPlayer(draw.places[b], b), chanceA: asPercent(beats(a, b)), outcome,
  };
  return (
    <>
      <div className={styles.court}>
        <Court
          match={shown}
          surface={draw.surface}
          state={winner !== null ? "over" : closed ? "locked" : "open"}
          own={{
            side, fresh, result: winner === null ? undefined : winner === calls[match] ? "right" : "wrong",
            points: { a: pointsAt(places, match, isHot(model, match, a)), b: pointsAt(places, match, isHot(model, match, b)) },
            onPick: (s) => onCall(match, place[s]),
          }}
        />
      </div>
      {winner !== null && winner !== calls[match] && <p className={styles.actual}>{shortName(draw.places[winner])} won the title</p>}
    </>
  );
}
