"use client";

import { countCalls, whereIs, roundsOf } from "@/lib/draw/bracket";
import { pointsAt } from "@/lib/draw/score";
import { roundName } from "@/lib/titles/chances";
import type { DrawState } from "./MyDraw";
import styles from "./my-draw.module.css";

/** A phone has room for one round at a time, and these choose which. */
export function RoundTabs({ state, part, round, onRound }: { state: DrawState; part: number[][]; round: number; onRound: (round: number) => void }) {
  const { places, slots, calls } = state;
  return (
    <div className={styles.tabs} role="group" aria-label="Round">
      {part.map((matches, i) => {
        const { made, of } = countCalls(slots, calls, matches);
        return (
          <button key={i} type="button" aria-pressed={i === round} onClick={() => onRound(i)}>
            {roundName(whereIs(places, matches[0]).round, roundsOf(places)).replace("Quarterfinal", "Quarters").replace("Semifinal", "Semis")}
            <small>
              {made}/{of}
            </small>
          </button>
        );
      })}
    </div>
  );
}

/** Heads a column with its round and what a right call in it earns. */
export function RoundHead({ state, matches }: { state: DrawState; matches: number[] }) {
  const name = roundName(whereIs(state.places, matches[0]).round, roundsOf(state.places));
  return (
    <p className={styles.round}>
      <b>{matches.length > 1 && !name.startsWith("Round") ? `${name}s` : name}</b>
      <span>{pointsAt(state.places, matches[0])} points{matches.length > 1 ? " each" : ""}</span>
    </p>
  );
}
