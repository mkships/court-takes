"use client";

import { plural } from "@/lib/format";
import { chanceOf, modelPick, pointsFor, tally } from "@/lib/scoring";
import { useTakes } from "@/lib/takes";
import type { BoardMatch, Side } from "@/lib/types";
import styles from "./today.module.css";

/** Before the results: what each side stands to win. After: what each side won. */
export function Scoreboard({ dayId, eight }: { dayId: string; eight: BoardMatch[] }) {
  const { picks, revealed } = useTakes();
  const settled = revealed.includes(dayId);

  const line = (pickFor: (m: BoardMatch) => Side | undefined) => {
    if (settled) {
      const { right, points } = tally(eight, pickFor);
      return { count: right, points };
    }
    const picked = eight.filter(pickFor);
    return { count: picked.length, points: picked.reduce((sum, m) => sum + pointsFor(chanceOf(m, pickFor(m)!)), 0) };
  };
  const you = line((m) => picks[m.id]);
  const model = line(modelPick);

  let verdict = "Points if every pick is right.";
  if (settled) {
    const gap = you.points - model.points;
    verdict = gap > 0 ? `You beat the model by ${gap} points.` : gap < 0 ? `The model won by ${-gap} points.` : "You and the model finished level.";
  }

  return (
    <section aria-label="You against the model" className={styles.board}>
      <h2>You against the model</h2>
      <dl>
        {([["You", you], ["Model’s Take", model]] as const).map(([name, score], i) => (
          <div key={name} data-mine={i === 0 || undefined}>
            <dt>
              {name}
              <small>{settled ? `${score.count} right` : `${score.count} ${plural(score.count, "pick")}`}</small>
            </dt>
            <dd>{score.points}</dd>
          </div>
        ))}
      </dl>
      <p aria-live="polite">{verdict}</p>
    </section>
  );
}
