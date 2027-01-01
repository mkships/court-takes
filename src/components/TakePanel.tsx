"use client";

import { modelCall, resultText, takeFeedback } from "@/lib/take-text";
import { useTakes } from "@/lib/takes";
import type { BoardMatch, MatchState, Side } from "@/lib/types";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { PickProblem } from "./PickProblem";
import { PickReason } from "./PickReason";
import styles from "./TakePanel.module.css";

/**
 * The answer to a pick: the kind of take, its points, the one fact that matters, then why they picked. It is there before a pick too, at the same height, so nothing moves on a tap.
 */
export function TakePanel({ match, state }: { match: BoardMatch; state: MatchState }) {
  const pick = useTakes().picks[match.id] as Side | undefined;
  const { icon, result, title, points } = takeFeedback(match, pick, state);
  return (
    <div className={styles.panel}>
      <div className={styles.call} data-picked={(pick && !result) || undefined} aria-live="polite">
        {result ? <Mark result={result} /> : icon && <Icon name={icon} size={22} />}
        <b>{title}</b>
        {points && (
          <p>
            <b>{points.amount}</b> {points.label} {points.more && <span>{points.more}</span>}
          </p>
        )}
      </div>
      <p className={styles.fact}>{state === "over" ? `${resultText(match)} ${modelCall(match)}` : match.why}</p>
      <div className={styles.reason}>
        {!pick && state === "open" && "Tap either side of the court"}
        <PickReason match={match} locked={state !== "open"} />
        <PickProblem matchId={match.id} />
      </div>
    </div>
  );
}
