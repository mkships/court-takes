"use client";

import { chanceOf, pointsFor, settle } from "@/lib/scoring";
import { takeFeedback } from "@/lib/take-text";
import { useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchState, Side } from "@/lib/types";
import { Ball } from "./Ball";
import { Icon } from "./Icon";
import { LocalTime } from "./LocalTime";
import { Mark } from "./Mark";
import { PickProblem } from "./PickProblem";
import { PickReason } from "./PickReason";
import styles from "./TakePanel.module.css";

/**
 * Under the court. The left says what to do and then what the pick means, with CourtTake AI's reason and the fan's own. The right has what a right pick
 * on each player earns, and the fan's pick is marked there. It has the same height before and after a pick, so nothing moves on a tap.
 */
export function TakePanel({ match, state }: { match: BoardMatch; state: MatchState }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const { icon, result, title, says, kind } = takeFeedback(match, pick, state);
  const over = state === "over";
  const winner = over ? match.outcome?.winner : undefined;
  return (
    <div className={styles.panel}>
      <div className={styles.words}>
        <p className={styles.call} data-picked={(pick && !result) || undefined} aria-live="polite">
          {result ? <Mark result={result} /> : icon && <Icon name={icon} size={22} />}
          <b>{title}</b>
        </p>
        <p className={styles.says}>{says}</p>
        <p className={styles.fact}>{over ? kind : match.why}</p>
        <div className={styles.reason}>
          {!pick && state === "open" && (match.real && match.startsAt ? <span>Picks close <LocalTime iso={match.startsAt} show="day" />. You can change yours until then.</span> : <span>A practice round, so you can change your pick at any time.</span>)}
          <PickReason match={match} locked={state !== "open"} />
          <PickProblem matchId={match.id} />
        </div>
      </div>
      <div className={styles.worth}>
        <p>{over ? "A right pick earned" : "A right pick earns"}</p>
        <ul>
          {(["a", "b"] as const).map((side) => (
            <li key={side} data-picked={(pick === side && !over) || undefined} data-lost={(winner && winner !== side) || undefined}>
              <span>
                <i>{match[side].short}</i>
                {pick === side && (over ? <Mark result={settle(match, side).result} size={18} /> : <Ball size={16} drop={wasJustPicked(match.id)} />)}
                {pick === side && <span className="srOnly">, your pick</span>}
              </span>
              <b>{pointsFor(chanceOf(match, side))}</b>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
