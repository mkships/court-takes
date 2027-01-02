import { aiReason, REASON_KEYS, REASONS, type Reason } from "@/lib/takes/reasons";
import type { BoardMatch, Side } from "@/lib/types";
import pill from "./Pill.module.css";
import styles from "./PickReason.module.css";

/** Asks why a fan made a pick, with every answer one tap away. `data-next` is where the focus goes when this appears. */
export function ReasonChoices({ name, reason, onChoose }: { name: string; reason?: Reason; onChoose: (reason: Reason | undefined) => void }) {
  return (
    <div role="group" aria-label={`Why ${name}?`} className={styles.ask} data-choosing>
      <p>Why {name}?</p>
      <div className={styles.choices}>
        {REASON_KEYS.map((key, i) => (
          <button
            key={key}
            type="button"
            className={`${pill.pill} ${pill.small}`}
            aria-pressed={key === reason}
            data-next={(reason ? key === reason : !i) || undefined}
            onClick={() => onChoose(key === reason ? undefined : key)}
          >
            {key === "history" ? "Meetings" : REASONS[key]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The fan's reason over CourtTake AI's, in the same rows as the points beside them. Without `onChange` the match takes no more picks. */
export function TwoReasons({ match, pick, reason, onChange }: { match: BoardMatch; pick: Side; reason: Reason; onChange?: () => void }) {
  const ai = aiReason(match, pick);
  return (
    <dl className={styles.two} aria-live="polite">
      <div data-mine>
        <dt>You</dt>
        <dd>
          <b>{REASONS[reason]}</b>
          {ai?.for && <span data-extra> for {match[pick].short}</span>}
        </dd>
        {onChange && (
          <dd>
            <button type="button" className={`${pill.pill} ${pill.small}`} aria-label="Change your reason" data-next onClick={onChange}>
              Change
            </button>
          </dd>
        )}
      </div>
      {ai && (
        <div>
          <dt>CourtTake AI</dt>
          <dd>
            <b>{ai.says}</b>
            {ai.for && ` for ${ai.for}`}
          </dd>
        </div>
      )}
    </dl>
  );
}
