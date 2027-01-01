"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { aiAnswer, inWords, REASON_KEYS, REASONS } from "@/lib/takes/reasons";
import { setReason, useTakes } from "@/lib/takes";
import type { BoardMatch, MatchState } from "@/lib/types";
import pill from "./Pill.module.css";
import styles from "./PickReason.module.css";

/**
 * Asks why a fan made a pick, with every answer one tap away, then sets the fan's reason beside CourtTake AI's.
 * `children` is CourtTake AI's own sentence. It gives its place to the question and comes back as the answer to it,
 * so the panel never has more in it than before.
 */
export function PickReason({ match, state, children }: { match: BoardMatch; state: MatchState; children: ReactNode }) {
  const { picks, reasons } = useTakes();
  const [changing, setChanging] = useState(false);
  const chosen = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  const pick = picks[match.id];
  const reason = reasons[match.id];
  const open = state === "open";
  const asking = open && !!pick && (!reason || changing);

  // The button that was pressed is gone, so focus goes to what took its place.
  useEffect(() => {
    if (moved.current) chosen.current?.focus({ preventScroll: true });
    moved.current = false;
  }, [asking]);

  if (asking)
    return (
      <div role="group" aria-label={`Why ${match[pick].short}?`} className={styles.ask} data-choosing>
        <p>Why {match[pick].short}?</p>
        <div className={styles.choices}>
          {REASON_KEYS.map((key, i) => (
            <button
              key={key}
              ref={(reason ? key === reason : !i) ? chosen : undefined}
              type="button"
              className={`${pill.pill} ${pill.small}`}
              aria-pressed={key === reason}
              onClick={() => {
                moved.current = true;
                setReason(match, key === reason ? undefined : key);
                setChanging(false);
              }}
            >
              {key === "history" ? "Meetings" : REASONS[key]}
            </button>
          ))}
        </div>
      </div>
    );
  return (
    <>
      {pick && reason && (
        <p className={styles.both} aria-live="polite">
          {open ? "You say " : "You said "}
          {open ? (
            <button
              ref={chosen}
              type="button"
              className={styles.mine}
              aria-label={`${REASONS[reason]}, change your reason`}
              onClick={() => {
                moved.current = true;
                setChanging(true);
              }}
            >
              {inWords(reason)}
            </button>
          ) : (
            inWords(reason)
          )}
          . {aiAnswer(match, pick, reason, !open)}
        </p>
      )}
      {children}
    </>
  );
}
