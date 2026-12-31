"use client";

import { resultText, takeCall } from "@/lib/take-text";
import { useTakes } from "@/lib/takes";
import type { BoardMatch, MatchState, Side } from "@/lib/types";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { PickProblem } from "./PickProblem";
import { PickReason } from "./PickReason";
import styles from "./TakePanel.module.css";

/**
 * What the fan's take on a match means, always in the same order: the kind of take and its points, the one fact that
 * matters, then why they picked. It is there before a pick too, at the same height, so nothing moves on a tap.
 */
export function TakePanel({ match, state }: { match: BoardMatch; state: MatchState }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const { icon, result, title, detail } = takeCall(match, pick, state);
  return (
    <div className={styles.panel}>
      <p className={styles.call} data-picked={(pick && !result) || undefined} aria-live="polite">
        {result ? (
          <Mark result={result} />
        ) : (
          icon && <Icon name={icon} size={22} />
        )}
        <span>
          <b>{title}</b>
          <small>{detail}</small>
        </span>
      </p>
      <p className={styles.fact}>{state === "over" ? resultText(match) : match.why}</p>
      <div className={styles.reason}>
        {!pick && state === "open" ? "Tap a side of the court to pick" : <PickReason match={match} locked={state !== "open"} />}
        <PickProblem matchId={match.id} />
      </div>
    </div>
  );
}
