"use client";

import { Match } from "./Match";
import type { DrawState } from "./MyDraw";
import { RoundHead, RoundTabs } from "./Rounds";
import styles from "./my-draw.module.css";

/** Sixteen places that play down to one. A call moves the player on to the next column. */
export function Part({ state, part, round, onRound, onCall }: { state: DrawState; part: number[][]; round: number; onRound: (round: number) => void; onCall: (match: number, place: number) => void }) {
  return (
    <>
      <RoundTabs state={state} part={part} round={round} onRound={onRound} />
      <div className={styles.bracket}>
        {part.map((matches, i) => (
          <div key={i} className={styles.column} data-shown={i === round || undefined}>
            <RoundHead state={state} matches={matches} />
            <ol>
              {matches.map((m) => (
                <li key={m}>
                  <Match state={state} match={m} onCall={onCall} />
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </>
  );
}
